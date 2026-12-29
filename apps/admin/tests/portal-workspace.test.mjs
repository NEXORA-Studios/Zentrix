import assert from "node:assert/strict";
import test from "node:test";
import { adminWorkspaceId, managedOrganizations, selectManagerWorkspace } from "../lib/workspace.ts";

const a = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const b = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const c = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const space = { kind: "organization", id: `org:${a}`, portals: ["admin"], isManager: true };
const choices = managedOrganizations([
    space,
    { ...space, id: `org:${b}`, isManager: false },
    { ...space, id: `org:${c}`, portals: ["teacher"] },
]);
const resolve = (...args) => selectManagerWorkspace(choices, adminWorkspaceId(...args));

test("unscoped retains default ordering, legacy and canonical routes resolve to the same manager workspace", () => {
    assert.equal(resolve(), undefined);
    assert.equal(resolve(undefined, a.toUpperCase()), `org:${a}`);
    assert.equal(resolve(`org:${a}`), `org:${a}`);
    assert.equal(resolve(`org:${a}`, a), `org:${a}`);
});

test("non-manager, no admin portal, non-member, personal, malformed or conflicting requests never default", () => {
    assert.deepEqual(choices, [space]);
    for (const value of ["personal", "platform", "", a, `org:${b}`, `org:${c}`, `org:${a.replace(/^a/, "d")}`, [`org:${a}`]]) {
        assert.equal(resolve(value), null);
    }
    assert.equal(resolve(`org:${a}`, b), null);
    assert.equal(resolve(undefined, [a, b]), null);
    assert.equal(resolve(undefined, b), null);
    assert.equal(selectManagerWorkspace([], undefined), null);
});
