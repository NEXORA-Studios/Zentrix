#!/usr/bin/env node
/**
 * Staging load test for the one-shot run queue.
 *
 * Creates throwaway fixtures with the service role (Auth admin API + tables),
 * asks every student for a run at the same time, samples the queue while the
 * worker drains it, then deletes everything it created.
 *
 * Refuses to run unless ZENTRIX_LOAD_TEST=1, because it writes real rows.
 *
 *   ZENTRIX_LOAD_TEST=1 \
 *   SUPABASE_URL=https://supabase.example \
 *   SUPABASE_SERVICE_ROLE_KEY=... \
 *   ZENTRIX_LOAD_IMAGE=sha256:... \
 *   node scripts/load-runs.mjs --students 8 --runs 1
 */
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import process from "node:process";

const args = new Map(
    process.argv.slice(2).flatMap((value, index, all) => (value.startsWith("--") ? [[value.slice(2), all[index + 1]]] : []))
);
const studentCount = Number(args.get("students") ?? 8);
const runsPerStudent = Number(args.get("runs") ?? 1);
const timeoutSeconds = Number(args.get("timeout") ?? 180);

if (process.env.ZENTRIX_LOAD_TEST !== "1") {
    console.error("Refusing to run: set ZENTRIX_LOAD_TEST=1 to confirm this writes staging data.");
    process.exit(2);
}
const url = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const imageDigest = process.env.ZENTRIX_LOAD_IMAGE;
if (!url || !serviceRoleKey || !imageDigest) {
    console.error("SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ZENTRIX_LOAD_IMAGE are required.");
    process.exit(2);
}

const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const tag = randomUUID().slice(0, 8);
const ids = {
    classId: randomUUID(),
    courseId: randomUUID(),
    versionId: randomUUID(),
    offeringId: randomUUID(),
    taskId: randomUUID(),
    environmentKey: `load-${tag}`,
    students: [],
};

const document = {
    cells: [
        {
            id: "c1",
            cell_type: "code",
            source: "import time\ntime.sleep(1)\nprint(sum(range(200000)))",
            metadata: {},
            outputs: [],
        },
    ],
    metadata: {},
    nbformat: 4,
    nbformat_minor: 5,
};

async function insert(table, rows) {
    const { error } = await admin.from(table).insert(rows);
    if (error) throw new Error(`${table}: ${error.message}`);
}

async function createFixtures() {
    for (let index = 0; index < studentCount; index += 1) {
        const email = `load-${tag}-${index}@app.zentrix`;
        const { data, error } = await admin.auth.admin.createUser({
            email,
            password: `load-${tag}-${index}-Aa1`,
            email_confirm: true,
        });
        if (error || !data.user) throw new Error(`auth user: ${error?.message ?? "unknown"}`);
        ids.students.push({ id: data.user.id, username: `load-${tag}-${index}`.slice(0, 40) });
    }

    await insert(
        "profiles",
        ids.students.map((student) => ({
            user_id: student.id,
            username: student.username,
            display_name: `Load ${student.username}`,
            role: "student",
            must_change_password: false,
        }))
    );
    await insert("classes", [{ id: ids.classId, name: `Load ${tag}`, timezone: "Asia/Shanghai" }]);
    await insert(
        "class_memberships",
        ids.students.map((student) => ({ class_id: ids.classId, student_id: student.id }))
    );
    await insert("courses", [
        { id: ids.courseId, slug: `load-${tag}`, title: `Load ${tag}`, status: "published", owner_id: ids.students[0].id },
    ]);
    await insert("course_versions", [
        {
            id: ids.versionId,
            course_id: ids.courseId,
            version_number: 1,
            status: "published",
            title: `Load ${tag} v1`,
            created_by: ids.students[0].id,
            published_at: new Date().toISOString(),
        },
    ]);
    await insert("class_course_offerings", [
        {
            id: ids.offeringId,
            class_id: ids.classId,
            course_version_id: ids.versionId,
            name: `Load ${tag} offering`,
            timezone: "Asia/Shanghai",
        },
    ]);
    await insert("tasks", [
        {
            id: ids.taskId,
            course_version_id: ids.versionId,
            slug: `load-${tag}`,
            kind: "notebook",
            title: `Load ${tag}`,
            required: true,
            position: 1,
            environment_key: ids.environmentKey,
            notebook_template: { cells: [] },
            test_config: { mode: "io", tests: [{ visibility: "public", points: 100, input: "", expectedOutput: "ok" }] },
        },
    ]);
    await insert("managed_environments", [
        {
            environment_key: ids.environmentKey,
            display_name: `Load ${tag}`,
            category: "python_basic",
            python_version: "3.12.1",
            image_digest: imageDigest,
            dependency_lock: "",
            status: "active",
            created_by: ids.students[0].id,
        },
    ]);
}

async function cleanup() {
    await admin.from("execution_runs").delete().eq("offering_id", ids.offeringId);
    await admin.from("tasks").delete().eq("id", ids.taskId);
    await admin.from("class_course_offerings").delete().eq("id", ids.offeringId);
    await admin.from("course_versions").delete().eq("id", ids.versionId);
    await admin.from("courses").delete().eq("id", ids.courseId);
    await admin.from("class_memberships").delete().eq("class_id", ids.classId);
    await admin.from("classes").delete().eq("id", ids.classId);
    await admin.from("managed_environments").delete().eq("environment_key", ids.environmentKey);
    for (const student of ids.students) {
        await admin.from("profiles").delete().eq("user_id", student.id);
        await admin.auth.admin.deleteUser(student.id).catch(() => {});
    }
}

async function countStatus(statuses) {
    const { count } = await admin
        .from("execution_runs")
        .select("id", { count: "exact", head: true })
        .eq("offering_id", ids.offeringId)
        .in("status", statuses);
    return count ?? 0;
}

async function main() {
    await createFixtures();

    const enqueued = [];
    const startedAt = Date.now();
    await Promise.all(
        ids.students.flatMap((student) =>
            Array.from({ length: runsPerStudent }, async () => {
                const begin = performance.now();
                const { data, error } = await admin.rpc("server_request_notebook_run", {
                    p_student_id: student.id,
                    p_offering_id: ids.offeringId,
                    p_task_id: ids.taskId,
                    p_idempotency_key: randomUUID(),
                    p_document: document,
                    p_cell_index: null,
                });
                enqueued.push({ ms: performance.now() - begin, ok: !error, error: error?.message ?? null, id: data ?? null });
            })
        )
    );

    const samples = [];
    let maxConcurrent = 0;
    const deadline = startedAt + timeoutSeconds * 1000;
    const expected = enqueued.filter((item) => item.ok).length;
    while (Date.now() < deadline) {
        const [running, queued, done] = await Promise.all([
            countStatus(["running"]),
            countStatus(["queued"]),
            countStatus(["completed", "failed", "timeout", "resource_limit", "system_failure"]),
        ]);
        maxConcurrent = Math.max(maxConcurrent, running);
        samples.push({ t: Date.now() - startedAt, running, queued, done });
        if (queued === 0 && done >= expected) break;
        await new Promise((resolve) => setTimeout(resolve, 250));
    }

    const { data: rows } = await admin
        .from("execution_runs")
        .select("status, result, created_at, started_at, completed_at")
        .eq("offering_id", ids.offeringId);
    const final = rows ?? [];
    const latencies = enqueued.map((item) => item.ms).sort((a, b) => a - b);
    const durations = final
        .filter((row) => row.started_at && row.completed_at)
        .map((row) => (Date.parse(row.completed_at) - Date.parse(row.started_at)) / 1000)
        .sort((a, b) => a - b);

    console.log(
        JSON.stringify(
            {
                students: studentCount,
                requested: enqueued.length,
                accepted: expected,
                rejected: enqueued.filter((item) => !item.ok).map((item) => item.error),
                enqueueMs: {
                    p50: Math.round(latencies[Math.floor(latencies.length / 2)] ?? 0),
                    max: Math.round(latencies[latencies.length - 1] ?? 0),
                },
                maxConcurrentRunning: maxConcurrent,
                queueSeconds: Number(((samples.at(-1)?.t ?? 0) / 1000).toFixed(1)),
                statuses: final.reduce((acc, row) => ({ ...acc, [row.status]: (acc[row.status] ?? 0) + 1 }), {}),
                runSeconds: {
                    p50: Number((durations[Math.floor(durations.length / 2)] ?? 0).toFixed(2)),
                    max: Number((durations.at(-1) ?? 0).toFixed(2)),
                },
            },
            null,
            2
        )
    );

    await cleanup();
}

main().catch(async (error) => {
    console.error(error instanceof Error ? error.message : error);
    try {
        await cleanup();
    } catch {
        /* best effort */
    }
    process.exitCode = 1;
});
