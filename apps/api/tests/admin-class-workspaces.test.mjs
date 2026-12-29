import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith(".") && !extname(specifier)) return nextResolve(`${specifier}.ts`, context);
        return nextResolve(specifier, context);
    },
});
const { classes, createClass, setMembership } = await import("../src/handlers/admin.ts");
const { creationRequest, creationError } = await import("../../console/lib/class-creation.ts");
const teacherId = "10000000-0000-4000-8000-000000000001";
const org = "20000000-0000-4000-8000-000000000001";
const classId = "30000000-0000-4000-8000-000000000001";
const legacy = { name: "Algebra", timezone: "UTC" };
const personal = { ...legacy, teacherId, workspaceType: "personal", organizationId: null };

function submit(body, calls, result = { data: classId, error: null }) {
    return createClass({
        body: async () => body,
        principal: {
            supabase: {
                rpc(name, args) {
                    calls.push([name, args]);
                    return result;
                },
            },
        },
    });
}

for (const workspace of ["personal", org]) {
    test(`Console form submits explicit ${workspace === org ? "organization" : "personal"} target to authenticated RPC`, async () => {
        const form = new FormData();
        for (const [key, value] of Object.entries({ ...legacy, name: " Algebra ", teacherId, workspace })) form.set(key, value);
        const calls = [];
        assert.deepEqual(await submit(creationRequest(form), calls), { status: "ok", classId });
        assert.deepEqual(calls, [
            [
                "admin_create_class",
                {
                    p_name: "Algebra",
                    p_timezone: "UTC",
                    p_teacher_id: teacherId,
                    p_workspace_type: workspace === org ? "organization" : "personal",
                    p_organization_id: workspace === org ? org : null,
                },
            ],
        ]);
        form.delete("workspace");
        assert.equal(creationRequest(form), null);
        form.set("workspace", workspace);
        form.delete("teacherId");
        assert.equal(creationRequest(form), null);
    });
}

test("only the original name and timezone body can use the two-argument RPC", async () => {
    const calls = [];
    assert.deepEqual(await submit(legacy, calls), { status: "ok" });
    for (const body of [
        { ...legacy, teacherId },
        { ...legacy, organizationId: null },
        { ...legacy, workspace_type: "personal" },
        { ...personal, teacherId: "invalid" },
        { ...personal, workspaceType: "legacy" },
        { ...personal, organizationId: org },
        { ...personal, organizationId: undefined },
        { ...personal, workspaceType: "organization" },
        { ...personal, workspaceType: "organization", organizationId: "invalid" },
        { ...personal, name: " " },
        { ...personal, timezone: "" },
    ])
        await assert.rejects(submit(body, calls), { status: 400 });
    assert.deepEqual(calls, [["admin_create_class", { p_name: "Algebra", p_timezone: "UTC" }]]);
});

test("expired, unauthorized, invalid, unavailable and ambiguous writes provide feedback without legacy retry", async () => {
    for (const [code, status, message] of [
        ["55000", 409, /有效授权/],
        ["42501", 403, /组织成员资格/],
        ["22023", 400, /时区/],
        ["PGRST202", 500, /避免重复创建/],
        [null, 500, /避免重复创建/],
    ]) {
        const calls = [];
        await assert.rejects(submit(personal, calls, { data: null, error: code && { code } }), { status });
        assert.match(creationError(status), message);
        assert.equal(calls.length, 1);
        assert.equal(calls[0][1].p_teacher_id, teacherId);
    }
});

function changeMember({ role = "teacher", assign = true, code } = {}) {
    const calls = [];
    return {
        calls,
        result: setMembership({
            params: { classId },
            body: async () => ({ role, assign, userId: teacherId, reason: " semester change " }),
            principal: {
                supabase: {
                    rpc(name, args) {
                        calls.push([name, args]);
                        return { error: code ? { code, message: "db detail" } : null };
                    },
                },
            },
        }),
    };
}

test("Console membership changes call the authenticated role-specific RPC exactly once", async () => {
    for (const role of ["teacher", "student"]) {
        for (const assign of [true, false]) {
            const { calls, result } = changeMember({ role, assign });
            assert.deepEqual(await result, { status: "ok" });
            assert.deepEqual(calls, [[role === "teacher" ? "admin_set_class_teacher" : "admin_set_class_member", {
                p_class_id: classId,
                [`p_${role}_id`]: teacherId,
                p_assign: assign,
                p_reason: "semester change",
            }]]);
        }
    }
});

test("Console membership changes surface actionable authorization, capacity and missing class errors", async () => {
    for (const [role, code, status, message] of [
        ["teacher", "42501", 403, /组织成员资格/],
        ["teacher", "55000", 409, /有效授权/],
        ["student", "55000", 409, /可用席位/],
        ["teacher", "P0002", 404, /班级不存在/],
        ["student", "22023", 400, /db detail/],
    ]) {
        const { calls, result } = changeMember({ role, code });
        await assert.rejects(result, { status, message });
        assert.equal(calls.length, 1);
    }
});

test("options use active granted roles and non-removed memberships; fixed ownership survives teacher reassignment", async () => {
    const admin = createClient("https://example.invalid", "fixture", {
        global: {
            async fetch(url) {
                const { pathname, searchParams: params } = new URL(url);
                const table = pathname.split("/").at(-1);
                if (table === "profiles" && params.has("user_roles.role")) {
                    assert.equal(params.get("status"), "eq.active");
                    assert.equal(params.get("user_roles.role"), "eq.teacher");
                    assert.match(params.get("select"), /user_roles!user_roles_user_id_fkey!inner/);
                    assert.equal(params.get("memberships.removed_at"), "is.null");
                    return Response.json([
                        {
                            user_id: teacherId,
                            username: "lin",
                            memberships: [{ organization_id: org, organization: { name: "School" } }],
                        },
                        { user_id: "other", username: "lee", memberships: [] },
                    ]);
                }
                if (table === "profiles") {
                    assert.match(params.get("user_id"), new RegExp(teacherId));
                    return Response.json([{ user_id: teacherId, username: "lin" }]);
                }
                if (table === "classes")
                    return Response.json([
                        { id: classId, workspace_type: "personal", personal_owner_id: teacherId },
                        {
                            id: "second",
                            workspace_type: "organization",
                            organization_id: org,
                            organization: { name: "School" },
                        },
                        { id: "old", workspace_type: "legacy", organization_id: null },
                    ]);
                return Response.json([]);
            },
        },
    });
    const result = await classes({
        principal: { admin: () => admin },
        url: new URL("https://example.invalid/?includeCreationTeachers=true"),
    });
    assert.deepEqual(result.creationTeachers, [
        { userId: teacherId, name: "lin", organizations: [{ id: org, name: "School" }] },
        { userId: "other", name: "lee", organizations: [] },
    ]);
    assert.deepEqual(
        result.classes.map((item) => [item.workspaceType, item.workspaceName]),
        [
            ["personal", "lin"],
            ["organization", "School"],
            ["legacy", null],
        ]
    );
});
