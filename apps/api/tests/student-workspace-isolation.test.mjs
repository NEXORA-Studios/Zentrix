import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

registerHooks({
    resolve(specifier, context, next) {
        return next(specifier.startsWith(".") && !extname(specifier) ? `${specifier}.ts` : specifier, context);
    },
});
const student = await import("../src/handlers/student.ts");
const uuid = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [user, a, b, left, empty, run, personalTeacher, legacyTeacher, otherTeacher] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(uuid);
const lessonId = uuid(55);
const taskId = uuid(56);
const notebook = { cells: [{ id: "answer", cell_type: "code", source: "2 + 2", metadata: { zentrix: { editable: true } } }] };
const classes = [a, b, left, null, null].map((organization_id, index) => ({
    id: uuid(10 + index),
    organization_id,
    name: ["Alpha", "Beta", "Left", "Personal", "Legacy"][index],
    workspace_type: organization_id ? "organization" : index === 3 ? "personal" : "legacy",
    personal_owner_id: index === 3 ? personalTeacher : null,
    status: index === 4 ? "ended" : "active",
    timezone: "UTC",
}));
const offerings = classes.map((row, index) => ({
    id: uuid(20 + index),
    class_id: row.id,
    name: row.name,
    classes: row,
    course_version_id: uuid(30),
    course_versions: { title: "Course", version_number: 1 },
    status: "active",
}));
const org = (id) => `org:${id}`;

function context(workspace, index = 0, roles = ["student"], options = {}) {
    const { grants = [], closed = true, ready = false, queueError = null, missingRun = false } = options;
    let savedRevision = options.savedRevision ?? 1;
    const url = new URL("https://api.test/v1/student/classes");
    if (workspace !== undefined) url.searchParams.set("workspace", workspace);
    const calls = [];
    const supabase = createClient("https://example.invalid", "fixture", {
        global: {
            async fetch(input, init) {
                const { searchParams: q, pathname } = new URL(input);
                const table = pathname.split("/").at(-1);
                calls.push({ table, q, method: init.method });
                const matches = (field, id) =>
                    !q.has(field) ||
                    q.get(field) === `eq.${id}` ||
                    q.get(field).includes(`(${id})`) ||
                    q.get(field).slice(4, -1).split(",").includes(id);
                switch (table) {
                    case "organization_members":
                        assert.equal(q.get("user_id"), `eq.${user}`);
                        assert.equal(q.get("removed_at"), "is.null");
                        return Response.json(
                            [a, b, empty]
                                .filter((id) => matches("organization_id", id))
                                .map((organization_id) => ({ organization_id, organization: { name: organization_id } }))
                        );
                    case "class_memberships":
                        assert.equal(q.get("student_id"), `eq.${user}`);
                        assert.equal(q.get("removed_at"), "is.null");
                        return Response.json(
                            classes
                                .filter(
                                    (row) =>
                                        matches("class_id", row.id) &&
                                        matches("classes.organization_id", row.organization_id) &&
                                        matches("classroom.organization_id", row.organization_id)
                                )
                                .map((row) => ({ classes: row, classroom: row, assigned_at: "2026-01-01" }))
                        );
                    case "class_course_offerings":
                        return Response.json(
                            offerings.filter((row) => matches("id", row.id) && matches("class_id", row.class_id))
                        );
                    case "subscriptions":
                        if (q.has("seat.user_id")) {
                            assert.equal(q.get("seat.user_id"), `eq.${user}`);
                            assert.equal(q.get("seat.removed_at"), "is.null");
                        }
                        return Response.json(
                            [{ ownerType: "organization", owner: a }, ...grants]
                                .map(({ ownerType = "account", owner, status = "active", end = null, seat = false }, i) => ({
                                    id: uuid(40 + i),
                                    owner_type: ownerType,
                                    owner_id: owner,
                                    status,
                                    end,
                                    seat,
                                }))
                                .filter((row) => matches("owner_type", row.owner_type) && matches("owner_id", row.owner_id))
                                .filter((row) => matches("status", row.status))
                                .filter((row) => !row.end || !q.has("or") || Date.parse(row.end) > Date.now())
                                .filter((row) => !q.has("seat.user_id") || row.seat === true)
                        );
                    case "server_effective_subscription":
                    case "server_sync_account_pause":
                        return Response.json([]);
                    case "lesson_check_runs":
                    case "execution_runs":
                        assert.equal(q.get("student_id"), `eq.${user}`);
                        return Response.json([{ status: "running", offering_id: offerings[index].id }]);
                    case "submit_lesson_check":
                        assert.equal(JSON.parse(init.body).p_offering_id, offerings[index].id);
                        return Response.json({ score: 100, passed: true });
                    case "class_teachers":
                        assert.equal(q.get("class_id"), `eq.${classes[4].id}`);
                        return Response.json([{ teacher_id: legacyTeacher }]);
                    case "lessons":
                        return Response.json([{ id: lessonId, slug: "intro", course_version_id: uuid(30), required: true }]);
                    case "tasks":
                        return Response.json([{ id: taskId, slug: "project", course_version_id: uuid(30), kind: "notebook" }]);
                    case "get_offering_lesson_access":
                        return Response.json([{ lesson_id: lessonId, is_open: !closed, opens_at: null }]);
                    case "get_offering_task_access":
                        return Response.json([{ task_id: taskId, is_open: !closed, opens_at: null }]);
                    case "get_lesson_content":
                        return Response.json({ content_markdown: "Welcome" });
                    case "get_task_content":
                        return Response.json({ notebook_template: notebook, environment_key: "python_basic" });
                    case "notebook_workspaces":
                        if (init.method === "PATCH") {
                            assert.equal(q.get("revision"), `eq.${savedRevision}`);
                            savedRevision = JSON.parse(init.body).revision;
                            return Response.json([{ revision: savedRevision }]);
                        }
                        return Response.json([{ id: uuid(70), revision: savedRevision, document: notebook }]);
                    case "managed_environments":
                        return Response.json([{ status: "active" }]);
                    case "execution_nodes":
                        return Response.json(
                            ready
                                ? [
                                      {
                                          cpu_capacity: 4,
                                          memory_capacity_mib: 8192,
                                          disk_capacity_mib: 24576,
                                          security_attested: true,
                                          seccomp_profile_digest: `sha256:${"a".repeat(64)}`,
                                          rootless_runtime: true,
                                          network_isolation_verified: true,
                                          read_only_root_verified: true,
                                          no_host_mounts_verified: true,
                                          resource_limits_verified: true,
                                      },
                                  ]
                                : []
                        );
                    case "server_request_notebook_run": {
                        assert.equal(JSON.parse(init.body).p_offering_id, offerings[index].id);
                        if (queueError) return Response.json({ code: queueError }, { status: 409 });
                        return Response.json(missingRun ? null : run);
                    }
                    case "submission_snapshots":
                    case "lesson_checks":
                    case "course-content":
                    case "learning_records":
                    case "grade_feedback":
                        return Response.json([]);
                    default:
                        throw new Error(`Unexpected call ${table}`);
                }
            },
        },
    });
    return {
        url,
        calls,
        principal: { profile: { user_id: user, roles }, supabase, admin: () => supabase },
        params: { offeringId: offerings[index].id, runId: run, lessonSlug: "intro", taskSlug: "project" },
        body: async () => ({
            offeringId: offerings[index].id,
            taskId,
            revision: 1,
            document: notebook,
            checkId: uuid(55),
            answers: {},
        }),
    };
}

test("personal includes legacy; organization lists, feedback and courses stay in the selected class set", async () => {
    for (const [workspace, expected] of [
        ["personal", ["Personal", "Legacy"]],
        [org(a), ["Alpha"]],
        [org(b), ["Beta"]],
        [undefined, ["Alpha", "Beta", "Personal", "Legacy"]],
    ]) {
        const ctx = context(workspace);
        assert.deepEqual(
            (await student.classes(ctx)).classes.map((row) => row.name),
            expected
        );
        const allowed = offerings.filter((row) => expected.includes(row.name)).map((row) => row.id);
        assert.deepEqual(
            (await student.courses(ctx)).courses.map((row) => row.offeringId),
            allowed
        );
        await student.overview(ctx);
        const feedback = ctx.calls.find((call) => call.table === "grade_feedback").q;
        assert.equal(feedback.get("submission_snapshots.offering_id"), `in.(${allowed})`);
        assert.equal(feedback.get("submission_snapshots.student_id"), `eq.${user}`);
    }
});

test("path-selected student requests scope reads and reject cross-workspace writes", async () => {
    const scoped = { ...context(undefined), workspace: org(a) };
    assert.deepEqual(
        (await student.classes(scoped)).classes.map(({ name }) => name),
        ["Alpha"]
    );
    await assert.rejects(student.submitLessonCheck({ ...context(undefined, 1), workspace: org(a) }), { status: 404 });
    await assert.rejects(student.classes({ ...scoped, workspace: org(left) }), { status: 403 });
});

test("invalid, duplicate, departed, not enrolled or wrong role requests fail closed", async () => {
    for (const id of ["", "platform", "org:bad", "bad"]) await assert.rejects(student.classes(context(id)), { status: 400 });
    const duplicate = context("personal");
    duplicate.url.searchParams.append("workspace", org(a));
    await assert.rejects(student.classes(duplicate), { status: 400 });
    for (const ctx of [context(org(left)), context(org(empty)), context(org(a), 0, ["teacher"])]) {
        await assert.rejects(student.classes(ctx), { status: 403 });
    }
});

test("course details, run polling and every mutation reject another enrolled organization's resources", async () => {
    for (const handler of [
        student.course,
        student.lesson,
        student.task,
        student.runStatus,
        student.lessonCheckRunStatus,
        student.saveNotebook,
        student.requestRun,
        student.submitNotebook,
        student.requestLessonCheckRun,
        student.submitLessonCheck,
    ]) {
        await assert.rejects(handler(context(org(a), 1)), { status: 404 });
    }
    assert.deepEqual(await student.runStatus(context(org(a))), { status: "running" });
});

test("unscoped bookmarks and explicit writes honor the resource's entitlement, never a different live grant", async () => {
    for (const id of [undefined, org(b)]) await assert.rejects(student.submitLessonCheck(context(id, 1)), { status: 403 });
    for (const id of [undefined, org(a)])
        assert.deepEqual(await student.submitLessonCheck(context(id)), { score: 100, passed: true });
    await assert.rejects(student.submitLessonCheck(context("personal", 4)), { status: 403 });
    await assert.rejects(student.submitLessonCheck(context(undefined, 2)), { status: 404 });
});

const accessCases = [
    {
        title: "unrelated own and teacher grants",
        grants: [{ owner: user }, { owner: otherTeacher, seat: true }],
        personal: false,
        legacy: true,
    },
    {
        title: "expired target teacher with a valid seat",
        grants: [{ owner: personalTeacher, seat: true, end: "2000-01-01" }],
        personal: false,
        legacy: false,
    },
    { title: "live target teacher without a valid seat", grants: [{ owner: personalTeacher }], personal: false, legacy: false },
    { title: "target teacher and valid seat", grants: [{ owner: personalTeacher, seat: true }], personal: true, legacy: false },
    {
        title: "actual legacy teacher and valid seat",
        grants: [{ owner: legacyTeacher, seat: true }],
        personal: false,
        legacy: true,
    },
];

for (const { title, grants, personal, legacy } of accessCases) {
    test(`resource grants are isolated: ${title}`, async () => {
        for (const workspace of [undefined, "personal"]) {
            for (const [index, writable] of [
                [3, personal],
                [4, legacy],
            ]) {
                const ctx = context(workspace, index, ["student"], { grants });
                const expected = !writable;
                assert.equal((await student.course(ctx)).readOnly, expected);
                assert.equal((await student.lesson(ctx)).readOnly, expected);
                assert.equal((await student.task(ctx)).readOnly, expected);
                if (writable) assert.deepEqual(await student.submitLessonCheck(ctx), { score: 100, passed: true });
                else {
                    await assert.rejects(student.submitLessonCheck(ctx), { status: 403 });
                    assert.ok(!ctx.calls.some(({ table }) => table === "submit_lesson_check"));
                }
            }
        }
    });
}

test("course summaries and open lesson/Notebook bookmarks expose offering-level read-only state", async () => {
    const grants = [{ owner: personalTeacher, seat: true }];
    const active = context(undefined, 0, ["student"], { grants, closed: false });
    const expired = context(undefined, 1, ["student"], { grants, closed: false });
    assert.deepEqual(
        (await student.courses(active)).courses.map(({ readOnly }) => readOnly),
        [false, true, false, true]
    );
    assert.deepEqual(
        (await student.overview(active)).courses.map(({ readOnly }) => readOnly),
        [false, true, false, true]
    );
    for (const [ctx, readOnly] of [
        [active, false],
        [expired, true],
    ]) {
        const lesson = await student.lesson(ctx);
        const task = await student.task(ctx);
        assert.deepEqual([lesson.isOpen, task.isOpen, lesson.readOnly, task.readOnly], [true, true, readOnly, readOnly]);
        assert.equal(lesson.contentMarkdown, "Welcome");
        assert.equal(task.workspace.revision, 1);
        assert.equal(
            ctx.calls.some(({ table, method }) => table === "learning_records" && method === "POST"),
            !readOnly
        );
    }
});

test("Notebook run returns the saved revision even if nothing was queued", async () => {
    for (const [options, expected, attempts] of [
        [{}, { status: "unavailable", revision: 2 }, 0],
        [{ ready: true, queueError: "55000" }, { status: "unavailable", revision: 2 }, 1],
        [{ ready: true, queueError: "XX000" }, { status: "error", revision: 2 }, 1],
        [{ ready: true, missingRun: true }, { status: "error", revision: 2 }, 1],
        [{ ready: true }, { status: "queued", runId: run, revision: 2 }, 1],
        [{ savedRevision: 5, ready: true }, { status: "error" }, 0],
    ]) {
        const ctx = context(undefined, 0, ["student"], options);
        assert.deepEqual(await student.requestRun(ctx), expected);
        assert.equal(ctx.calls.filter(({ table }) => table === "server_request_notebook_run").length, attempts);
    }
});
