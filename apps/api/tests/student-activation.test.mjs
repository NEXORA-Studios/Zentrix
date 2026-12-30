import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { isDeepStrictEqual } from "node:util";
import test from "node:test";

// Keep the real handlers and error mapping; supply a per-request authenticated principal.
const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier === "../auth") {
            return { shortCircuit: true, url: "data:text/javascript,export const authenticate = request => request.principal" };
        }
        return nextResolve(specifier === "../http" ? "../http.ts" : specifier, context);
    },
});
const { rolesMe, activateRole } = await import("../src/handlers/roles.ts");
hooks.deregister();

function fixture() {
    const preview = {
        class_id: "class-1",
        class_name: "算法一班",
        workspace_type: "organization",
        organization_id: "org-1",
        organization_name: "实验学校",
        organization_active: true,
        already_member: false,
        will_pause_personal: true,
        key_code: "not-for-display",
    };
    const state = {
        preview,
        failed: false,
        active: [],
        pending: ["student", "teacher"],
        writes: [],
        reads: 0,
        activation: null,
    };
    const admin = {
        from(table) {
            const rows = table === "user_roles" ? state.active : state.pending;
            return {
                data: rows.map((role) => ({ role })),
                select() {
                    return this;
                },
                eq(field, value) {
                    if (field === "user_id") assert.equal(value, "self");
                    if (field === "role") this.data = this.data.filter((row) => row.role === value);
                    return this;
                },
                is() {
                    return this;
                },
                maybeSingle() {
                    return { data: this.data[0] ?? null };
                },
            };
        },
        async rpc(name, args) {
            assert.equal(args.p_user_id, "self");
            if (name === "server_preview_student_activation") {
                state.reads++;
                return state.failed ? { error: { message: "private" } } : { data: state.preview };
            }
            assert.equal(name, "server_activate_role");
            if (args.p_role === "student" && !state.active.includes("student")) {
                const current = { ...state.preview };
                delete current.key_code;
                if (
                    !current.workspace_type ||
                    (current.workspace_type === "organization" && !isDeepStrictEqual(args.p_confirmation, current))
                ) {
                    return { error: { code: "P0409" } };
                }
            }
            state.writes.push(args);
            return { data: state.activation, error: null };
        },
    };
    const request = { principal: { profile: { user_id: "self" }, admin: () => admin } };
    return {
        state,
        read: async () => (await rolesMe({ request })).pendingRoles,
        submit: (body = {}) => activateRole({ request, body: async () => ({ role: "student", userId: "other", ...body }) }),
    };
}

test("organization admission requires the authenticated student's current disclosure", async () => {
    const { state, read, submit } = fixture();
    const [student] = await read();
    assert.match(student.detail, /算法一班.*\n.*自动加入组织「实验学校」.*\n.*个人授权将暂停/);
    assert.doesNotMatch(JSON.stringify(student), /not-for-display/);
    assert.ok(student.confirmation);
    await assert.rejects(submit(), { code: "conflict" });
    await assert.rejects(submit({ confirmation: true }), { code: "conflict" });
    await assert.rejects(submit({ confirmation: "malformed" }), { code: "conflict" });
    await assert.rejects(submit({ confirmation: student.confirmation.replace('"self"', '"other"') }), { code: "conflict" });
    assert.deepEqual(state.writes, []);
    await submit({ confirmation: student.confirmation });
    const expected = { ...state.preview };
    delete expected.key_code;
    assert.deepEqual(state.writes, [{ p_user_id: "self", p_role: "student", p_confirmation: expected }]);
    assert.equal(state.reads, 1, "POST must not run a separate preview RPC");
});

test("membership, organization, class or pause changes invalidate prior confirmation", async () => {
    const { state, read, submit } = fixture();
    for (const patch of [
        { organization_id: "org-2" },
        { class_id: "class-2" },
        { already_member: true },
        { will_pause_personal: false },
    ]) {
        const [{ confirmation }] = await read();
        Object.assign(state.preview, patch);
        await assert.rejects(submit({ confirmation }), { code: "conflict", status: 409, message: /刷新.*重新确认/ });
    }
    assert.deepEqual(state.writes, []);
    const [updated] = await read();
    assert.match(updated.detail, /已是「实验学校」的成员/);
    assert.doesNotMatch(updated.detail, /自动加入|个人授权将暂停/);
    await submit({ confirmation: updated.confirmation });
    assert.equal(state.writes.length, 1);
});

test("failed or incomplete preview blocks only student activation and can be retried", async () => {
    const { state, read, submit } = fixture();
    const saved = state.preview;
    for (const data of [saved, null, { ...saved, organization_name: null }]) {
        state.failed = data === saved;
        state.preview = data;
        const [student, teacher] = await read();
        assert.equal(student.previewUnavailable, true);
        assert.equal(student.confirmation, undefined);
        assert.doesNotMatch(student.detail, /private/);
        assert.equal(teacher.role, "teacher");
        await assert.rejects(submit(), { code: "conflict" });
    }
    assert.deepEqual(state.writes, []);
    state.preview = { ...saved, organization_active: false, will_pause_personal: false };
    const [retry] = await read();
    assert.match(retry.detail, /不会暂停个人授权/);
    assert.ok(!retry.previewUnavailable);
    await submit({ confirmation: retry.confirmation });
    assert.equal(state.writes.length, 1);
});

for (const workspace_type of ["personal", "legacy"]) {
    test(`${workspace_type} classes preserve role-only activation`, async () => {
        const { state, read, submit } = fixture();
        state.preview = { workspace_type, class_id: "class", class_name: "算法一班" };
        const [student] = await read();
        assert.match(student.detail, /算法一班/);
        assert.doesNotMatch(student.detail, /组织|暂停/);
        assert.equal(student.confirmation, undefined);
        await submit();
        assert.equal(state.writes.length, 1);
    });
}

test("teacher activation and already-active student retries do not require a pending preview", async () => {
    const { state, read, submit } = fixture();
    state.pending = ["teacher"];
    state.active = ["student"];
    await read();
    await submit({ role: "teacher" });
    await submit();
    assert.equal(state.reads, 0);
    assert.deepEqual(
        state.writes.map((args) => args.p_role),
        ["teacher", "student"]
    );
});

test("teacher activation preserves existing grants, reports a new trial expiry only when issued, and supports retries", async () => {
    const { state, read, submit } = fixture();
    state.pending = ["teacher"];
    const [teacher] = await read();
    assert.match(teacher.detail, /保留已有个人授权.*符合试用条件的新账号可获得 7 天/);
    for (const data of [
        { role: "teacher", already_active: false, trial_expires_at: null, subscription_id: "private" },
        { role: "teacher", already_active: false, trial_expires_at: "2030-01-01T00:00:00Z", subscription_id: "private" },
        { role: "teacher", already_active: true },
    ]) {
        state.activation = data;
        assert.deepEqual(await submit({ role: "teacher" }), {
            status: "activated",
            role: "teacher",
            ...("trial_expires_at" in data ? { trialExpiresAt: data.trial_expires_at } : {}),
        });
    }
});
