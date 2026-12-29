import assert from "node:assert/strict";
import test from "node:test";
import { createApiClient } from "../../../packages/api_client/src/client.ts";
import { splitWorkspacePath } from "@zentrix/package-api_client/workspace-path";
import { portalHref, teacherFetch, teacherWorkspaceId } from "../lib/workspace.ts";

const a = "org:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const b = "org:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
function context(href) {
    return splitWorkspacePath(new URL(href, "https://teacher.test").pathname)?.id;
}

test("portal and grading links keep the current workspace in the path", () => {
    for (const path of ["/portal", "/portal/classes", "/portal/grading", "/portal/grading/123", "/portal/profile"]) {
        assert.equal(context(portalHref(path)), undefined);
        for (const id of [a, b, "personal"]) assert.equal(context(portalHref(path, id)), id);
    }
    assert.equal(teacherWorkspaceId(a.slice(4)), a);
    assert.equal(
        portalHref("/portal/grading?tab=all#pending", "personal"),
        "/workspace/personal/portal/grading?tab=all#pending"
    );
});

test("parallel tabs scope every teaching read and action write, retaining the request body and leaving other services untouched", async () => {
    const baseUrl = "https://api.test/api";
    await Promise.all(
        [a, b, "personal", undefined].map(async (id) => {
            const workspace = context(portalHref("/portal/grading/123", id));
            const calls = [];
            const transport = async (input, init) => {
                const url = new URL(input);
                calls.push({ url, method: init?.method, body: init?.body });
                return Response.json({});
            };
            const fetchImpl = workspace ? teacherFetch(baseUrl, workspace, transport) : transport;
            const { teacher, auth } = createApiClient({ baseUrl, fetchImpl, getToken: () => "fixture" });
            await teacher.overview();
            await teacher.workspaces();
            await teacher.classes();
            await teacher.grading();
            await teacher.submission("123");
            await teacher.registrationKeys();
            await teacher.grade("123", { feedback: "ok" });
            await teacher.createClass({ name: "Test" });
            await teacher.createOffering({});
            await teacher.saveOfferingRules("123", {});
            await teacher.createRegistrationKey({});
            await teacher.revokeRegistrationKey("123");
            assert.equal(calls.length, 12);
            assert.equal(calls.filter(({ method }) => method !== "GET").length, 6);
            assert.deepEqual(JSON.parse(calls[6].body), { feedback: "ok" });
            for (const { url } of calls) {
                assert.equal(splitWorkspacePath(url.pathname.slice(4))?.id, id);
                assert.equal(url.searchParams.has("workspace"), false);
            }
            calls.length = 0;
            await auth.workspaces();
            await fetchImpl("https://other.test/api/v1/teacher/classes");
            await fetchImpl(`${baseUrl}/v1/student/classes`);
            assert.deepEqual(calls.map(({ url }) => url.pathname), [
                "/api/v1/auth/workspaces", "/api/v1/teacher/classes", "/api/v1/student/classes",
            ]);
            if (id) {
                await fetchImpl(`${baseUrl}/v1/teacher/classes?workspace=old&limit=3`);
                const { url } = calls.at(-1);
                assert.equal(splitWorkspacePath(url.pathname.slice(4))?.id, id);
                assert.equal(url.searchParams.has("workspace"), false);
                assert.equal(url.searchParams.get("limit"), "3");
            }
        })
    );
});
