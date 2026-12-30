import assert from "node:assert/strict";
import test from "node:test";
import {
    classWorkspaceId,
    loadRegistrationKeys,
    loadTeacherAccess,
    scopeClasses,
    teacherAuthorization,
    teacherChoices,
    teacherWorkspaceId,
} from "../lib/workspace.ts";

const a = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const b = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const accounts = [null, a, b].map((id) => ({
    id: id ? `org:${id}` : "personal",
    kind: id ? "organization" : "personal",
    name: id ?? "Personal",
    portals: ["teacher"],
    entitlement: { status: "active", readOnly: false },
}));
const grants = [null, a, b].map((organizationId) => ({
    workspaceType: organizationId ? "organization" : "personal",
    organizationId,
    canCreate: true,
}));
const list = {
    classes: [
        { id: "legacy", workspaceType: "legacy", organizationId: null },
        { id: "mine", workspaceType: "personal", organizationId: null, personalOwnerId: "me" },
        { id: "other", workspaceType: "personal", organizationId: null, personalOwnerId: "other" },
        ...[a, b].map((id) => ({ id, workspaceType: "organization", organizationId: id })),
    ],
    assignableVersions: ["v1"],
};
const keys = list.classes.map(({ id }) => ({ classId: id, code: `secret:${id}` }));

test("absent retains aggregate entry, raw UUID resolves to the canonical choice; malformed and repeated fail closed", () => {
    assert.equal(teacherWorkspaceId(undefined), undefined);
    assert.equal(teacherWorkspaceId(a.toUpperCase()), `org:${a}`);
    assert.equal(teacherWorkspaceId(`org:${a}`), `org:${a}`);
    assert.equal(teacherWorkspaceId("personal"), "personal");
    for (const invalid of ["", "org:", "org:personal", "platform", [a, b]]) assert.equal(teacherWorkspaceId(invalid), null);
});

test("server props contain only the selected classes and registration keys; only personal includes legacy", () => {
    for (const selected of teacherChoices(accounts, grants)) {
        const expected = selected.organizationId ? [selected.organizationId] : ["legacy", "mine"];
        const scoped = scopeClasses(list, keys, selected, "me");
        assert.deepEqual(
            scoped.data.classes.map((row) => row.id),
            expected
        );
        assert.deepEqual(
            scoped.keys.map((row) => row.classId),
            expected
        );
    }
});

test("an unrelated active grant, a personal student seat, or an absent teacher portal cannot grant writes", () => {
    const choices = teacherChoices(
        [
            accounts[0],
            { ...accounts[1], entitlement: { status: "expired", readOnly: true } },
            { ...accounts[2], portals: ["admin"] },
        ],
        grants.slice(1)
    );
    assert.deepEqual(choices.map(classWorkspaceId), ["personal", `org:${a}`]);
    for (const choice of choices) {
        assert.equal(choice.canCreate, false);
        const scoped = scopeClasses(list, keys, choice, "me");
        assert.deepEqual(scoped.keys, []);
        assert.deepEqual(scoped.data.assignableVersions, []);
    }
    assert.deepEqual(teacherChoices([], grants), []);
});

const unavailable = async () => {
    throw new Error("unavailable");
};

test("failed teacher queries are retryable, never grant writes, and differ from empty grants", async () => {
    for (const [directory, loadGrants] of [
        [async () => accounts, unavailable],
        [unavailable, async () => grants],
    ]) {
        const result = await loadTeacherAccess(directory, loadGrants);
        assert.equal(teacherAuthorization(result), "unavailable");
        assert.equal(
            result.choices.some(({ canCreate }) => canCreate),
            false
        );
    }
    const noGrants = await loadTeacherAccess(
        async () => accounts,
        async () => []
    );
    assert.equal(teacherAuthorization(noGrants, "personal"), "disabled");
    const noEntitlement = await loadTeacherAccess(
        async () => [{ ...accounts[0], entitlement: null }],
        async () => grants
    );
    assert.equal(teacherAuthorization(noEntitlement, "personal"), "unavailable");
    const ready = await loadTeacherAccess(
        async () => accounts,
        async () => grants
    );
    assert.equal(teacherAuthorization(ready, "personal"), "enabled");
});

test("key lookup distinguishes disabled, successful empty, failed and recovered results", async () => {
    let calls = 0;
    const load = async () => {
        calls++;
        return [];
    };
    assert.deepEqual(await loadRegistrationKeys("disabled", load), { status: "disabled", keys: [] });
    assert.deepEqual(await loadRegistrationKeys("unavailable", load), { status: "unavailable", keys: [] });
    assert.equal(calls, 0);
    assert.deepEqual(await loadRegistrationKeys("enabled", load), { status: "ready", keys: [] });
    assert.deepEqual(await loadRegistrationKeys("enabled", unavailable), { status: "unavailable", keys: [] });
    assert.deepEqual(await loadRegistrationKeys("enabled", async () => keys), { status: "ready", keys });
});
