import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (context.parentURL?.endsWith(".ts") && specifier.startsWith(".") && !extname(specifier))
            return nextResolve(`${specifier}.ts`, context);
        return nextResolve(specifier, context);
    },
});
const teacher = await import("../src/handlers/teacher.ts");
const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const user = id(0);
const org = `org:${id(1)}`;
const expired = `org:${id(2)}`;
const assignments = [
    ["personal", user, null],
    ["legacy", null, null],
    ["organization", null, id(1)],
    ["organization", null, id(2)],
    ["personal", id(9), null],
    ["organization", null, id(3)],
].map(([workspace_type, personal_owner_id, organization_id], i) => ({
    id: id(10 + i),
    workspace_type,
    personal_owner_id,
    organization_id,
    name: String(i),
    status: "active",
    timezone: "UTC",
}));
const before = structuredClone(assignments);
const submission = (class_id) => ({
    id: class_id,
    status: "completed",
    student_id: id(30),
    task_id: id(40),
    class_course_offerings: { class_id },
});

function setup({ personal = false, resource = id(12) } = {}) {
    const calls = [];
    const writes = [];
    const supabase = createClient("https://example.invalid", "fixture", {
        global: {
            async fetch(input, init) {
                const { pathname, searchParams: p } = new URL(input);
                const table = pathname.split("/").at(-1);
                calls.push({ table, p });
                switch (table) {
                    case "server_sync_account_pause":
                        return new Response(null, { status: 204 });
                    case "class_memberships":
                        return Response.json([]);
                    case "organization_members":
                        assert.equal(p.get("user_id"), `eq.${user}`);
                        assert.equal(p.get("removed_at"), "is.null");
                        return Response.json(
                            [id(1), id(2)]
                                .filter((key) => !p.has("organization_id") || p.get("organization_id").includes(key))
                                .map((organization_id) => ({
                                    organization_id,
                                    is_manager: false,
                                    organization: { name: organization_id },
                                }))
                        );
                    case "class_teachers": {
                        const filtered = assignments.filter(
                            (row) => !p.has("class_id") || p.get("class_id") === `eq.${row.id}`
                        );
                        return Response.json(filtered.map((row) => ({ classes: row, classroom: row })));
                    }
                    case "subscriptions": {
                        const active = p.has("status");
                        const account = p.get("owner_type") === "eq.account";
                        const owners = account ? (personal ? [user] : []) : active ? [id(1)] : [id(1), id(2)];
                        return Response.json(
                            owners
                                .filter((key) => p.get("owner_id").includes(key))
                                .map((owner_id) => ({
                                    id: id(60),
                                    owner_id,
                                    owner_type: account ? "account" : "organization",
                                    current_period_end: null,
                                    status: owner_id === id(2) ? "expired" : "active",
                                    plan: { name: "Teaching", features: [] },
                                }))
                        );
                    }
                    case "subscription_members":
                        return new Response(null, { headers: { "content-range": "*/1" } });
                    case "class_course_offerings":
                    case "registration_keys":
                        return Response.json(p.has("id") ? [{ class_id: resource }] : []);
                    case "submission_snapshots":
                        return Response.json(
                            p.has("id") ? [submission(resource)] : assignments.map((row) => submission(row.id))
                        );
                    case "teacher_list_registration_keys":
                        return Response.json(assignments.map((row) => ({ class_id: row.id, code: row.id })));
                    case "teacher_list_assignable_versions":
                        return Response.json([]);
                    default:
                        if (pathname.includes("/rpc/")) {
                            writes.push({ table, body: JSON.parse(init.body) });
                            return Response.json(id(70));
                        }
                        return Response.json([]);
                }
            },
        },
    });
    function context(workspace, target = resource) {
        const url = new URL("https://api.invalid/v1/teacher/classes");
        if (workspace !== undefined) url.searchParams.set("workspace", workspace);
        return {
            url,
            principal: { profile: { user_id: user, roles: ["student", "teacher"] }, supabase, admin: () => supabase },
            params: { keyId: id(50), offeringId: id(51), submissionId: id(52) },
            body: async () => ({
                classId: target,
                versionId: id(53),
                name: "Example",
                timezone: "UTC",
                workspaceType: "organization",
                organizationId: id(1),
                lessonRules: [],
                taskRules: [],
                rubric: {},
                manualScore: 50,
                decision: "passed",
            }),
        };
    }
    return { calls, writes, context };
}

test("personal, legacy and organization switching keeps ownership fixed and scopes overview, keys and grading before the limit", async () => {
    const { context, calls } = setup({ personal: true });
    for (const [workspace, ids] of [
        ["personal", [id(10), id(11)]],
        [org, [id(12)]],
        [expired, [id(13)]],
        ["personal", [id(10), id(11)]],
    ]) {
        const ctx = context(workspace);
        const result = await teacher.classes(ctx);
        assert.deepEqual(
            result.classes.map((row) => row.id),
            ids
        );
        assert.deepEqual(
            result.classes.map((row) => row.personalOwnerId),
            ids.map((key) => before.find((c) => c.id === key).personal_owner_id)
        );
        const overview = await teacher.overview(ctx);
        assert.deepEqual(
            overview.classes.map((row) => row.id),
            ids
        );
        assert.deepEqual(
            overview.pending.map((row) => row.submissionId),
            ids
        );
        assert.deepEqual(
            (await teacher.grading(ctx)).submissions.map((row) => row.submissionId),
            ids
        );
        assert.deepEqual(
            (await teacher.registrationKeys(ctx)).keys.map((row) => row.classId),
            workspace === expired ? [] : ids
        );
        const snapshots = calls.filter((c) => c.table === "submission_snapshots").slice(-2);
        for (const { p } of snapshots) assert.equal(p.get("class_course_offerings.class_id"), `in.(${ids.join(",")})`);
    }
    assert.ok(calls.filter((c) => c.table === "class_teachers").every((c) => c.p.get("teacher_id") === `eq.${user}`));
    assert.deepEqual(assignments, before);
});

test("unscoped reads retain valid read-only assignments and exclude classes outside the teacher's workspaces", async () => {
    const { context } = setup();
    const ctx = context();
    const expected = [id(10), id(11), id(12), id(13)];
    assert.deepEqual((await teacher.classes(ctx)).classes.map(({ id }) => id), expected);
    const overview = await teacher.overview(ctx);
    assert.deepEqual(overview.classes.map(({ id }) => id), expected);
    assert.deepEqual(overview.pending.map(({ submissionId }) => submissionId), expected);
    assert.deepEqual((await teacher.grading(ctx)).submissions.map(({ submissionId }) => submissionId), expected);
});

test("path-selected teaching requests enforce workspace membership and reject cross-workspace writes", async () => {
    const { context, writes } = setup({ personal: true });
    const scoped = { ...context(undefined), workspace: org };
    assert.deepEqual((await teacher.classes(scoped)).classes.map(({ id }) => id), [id(12)]);
    await assert.rejects(teacher.createClass({ ...scoped, workspace: "personal" }), { status: 403 });
    assert.equal(writes.length, 0);
});

test("empty, duplicate, bare UUID, wrong portal and removed membership never fall back to the full list", async () => {
    const { context } = setup();
    for (const workspace of ["", id(1), "org:bad", "platform", `org:${id(3)}`]) {
        await assert.rejects(teacher.classes(context(workspace)), (e) => [400, 403].includes(e.status));
    }
    const duplicate = context(org);
    duplicate.url.searchParams.append("workspace", "personal");
    await assert.rejects(teacher.overview(duplicate), { status: 400 });
    await assert.rejects(teacher.workspaces(context(`org:${id(3)}`)), { status: 403 });
    await assert.rejects(teacher.courses(context(org)), { status: 403 });
});

const mutations = [
    teacher.createOffering,
    teacher.saveOfferingRules,
    teacher.grade,
    teacher.createRegistrationKey,
    teacher.revokeRegistrationKey,
];

test("bound resources reject mismatched workspaces and unscoped writes still check actual class and teaching entitlement", async () => {
    for (const [workspace, resource] of [
        [org, id(13)],
        ["personal", id(12)],
        [undefined, id(10)],
        [undefined, id(13)],
        [undefined, id(14)],
        [undefined, id(15)],
        [undefined, id(90)],
    ]) {
        const { context, writes } = setup({ resource });
        for (const handler of mutations) await assert.rejects(handler(context(workspace)), { status: 403 }, handler.name);
        assert.deepEqual(writes, []);
    }
    const { context, writes, calls } = setup();
    await assert.rejects(teacher.submission(context(expired)), { status: 403 });
    await assert.rejects(teacher.createClass(context("personal")), { status: 403 });
    await assert.rejects(teacher.createCourse(context()), { status: 403 });
    await assert.rejects(teacher.createCourse(context(org)), { status: 403 });
    assert.ok(!calls.some((c) => c.table === "server_effective_subscription" || c.p.has("seat.user_id")));
    assert.deepEqual(writes, []);
});

test("live organization writes pass only for the assigned class and its actual offering, submission and key", async () => {
    const { context, writes } = setup();
    for (const workspace of [org, undefined]) {
        for (const handler of mutations) await handler(context(workspace));
    }
    const expected = [
        "teacher_create_offering",
        "teacher_save_offering_rules",
        "teacher_grade_submission",
        "teacher_create_registration_key",
        "teacher_revoke_registration_key",
    ];
    assert.deepEqual(
        writes.map((call) => call.table),
        [...expected, ...expected]
    );
    assert.deepEqual(
        (await teacher.registrationKeys(context())).keys.map((key) => key.classId),
        [id(12)]
    );
});
