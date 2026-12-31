import assert from "node:assert/strict";
import test from "node:test";
import { portalHref, studentFetch, studentWorkspace } from "../lib/workspace.ts";
import { splitApiWorkspacePath, splitWorkspacePath } from "@zentrix/package-api_client/workspace-path";
import { createApiClient } from "../../../packages/api_client/src/client.ts";

const id = "org:10000000-0000-4000-8000-000000000002";

test("portal links retain an exact selection; malformed or duplicate selections never become legacy", () => {
    const pick = (href) => splitWorkspacePath(new URL(href, "https://student.test").pathname)?.id;
    assert.equal(pick(portalHref("")), undefined);
    for (const workspace of [id, "personal"]) {
        const href = portalHref("", workspace);
        assert.equal(pick(href), workspace);
        assert.equal(splitWorkspacePath(href)?.path, "/");
    }
    const routes = [
        "/courses",
        "/courses/abc",
        "/courses/abc/lessons/lesson%20one",
        "/courses/abc/tasks/task%20one",
    ];
    for (const workspace of [id, "personal"]) {
        for (const route of routes) {
            const href = portalHref(route, workspace);
            assert.equal(pick(href), workspace);
            assert.equal(splitWorkspacePath(href)?.path, route);
        }
    }
    for (const route of routes) assert.equal(portalHref(route), route);
    const student = { id, kind: "organization", portals: ["student"] };
    const directory = [student, { id: "personal", kind: "personal", portals: ["teacher"] }];
    assert.equal(studentWorkspace(directory, id), student);
    assert.equal(studentWorkspace(directory, "personal"), undefined);
    assert.equal(studentWorkspace([], id), undefined);
});

test("concurrent student clients scope reads, writes and polling; auth and external URLs are untouched", async () => {
    const baseUrl = "https://api.test";
    await Promise.all(
        [id, "personal"].map(async (workspace) => {
            const calls = [];
            const fetchImpl = studentFetch(baseUrl, workspace, async (url, init) => {
                const endpoint = new URL(url);
                assert.equal(endpoint.searchParams.has("workspace"), false);
                calls.push([splitApiWorkspacePath(endpoint.pathname)?.id, init?.method]);
                return Response.json({});
            });
            const api = createApiClient({ baseUrl, getToken: () => "fixture", fetchImpl });
            await api.student.overview();
            await api.student.saveNotebook({});
            await api.student.runStatus("run");
            await api.auth.workspaces();
            await fetchImpl("https://api.test/v1/student/classes?workspace=old");
            await fetchImpl("https://other.test/v1/student/classes");
            assert.deepEqual(calls, [
                [workspace, "GET"],
                [workspace, "PUT"],
                [workspace, "GET"],
                [undefined, "GET"],
                [workspace, undefined],
                [undefined, undefined],
            ]);
        })
    );
});
