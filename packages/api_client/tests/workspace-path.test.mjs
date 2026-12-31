import assert from "node:assert/strict";
import test from "node:test";
import { queryWorkspace, routeWorkspace } from "../src/workspace-proxy.ts";
import { workspaceFetch } from "../src/workspace-path.ts";

const uuid = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const org = `org:${uuid}`;
const origin = "https://example.test";
const profile = { root: "/profile", legacy: queryWorkspace, allow: (id) => id !== "platform" };
const route = (path, options = profile) => routeWorkspace(new URL(path, origin), options);

test("legacy bookmarks and workspace roots redirect, retaining non-selector parameters", () => {
    const legacy = route(`/profile?workspace=${encodeURIComponent(org)}&page=2&tag=a&tag=b#pending`);
    assert.equal(legacy.kind, "redirect");
    assert.equal(legacy.url.href, `${origin}/workspace/${uuid}/profile?page=2&tag=a&tag=b#pending`);
    const root = route(`/workspace/${uuid}?page=2`);
    assert.equal(root.kind, "redirect");
    assert.equal(root.url.href, `${origin}/workspace/${uuid}/profile?page=2`);
});

test("scoped routes expose only the path-derived workspace and leave the request URL intact", () => {
    const path = `/workspace/${uuid}/profile?memberQuery=Lee`;
    const url = new URL(path, origin);
    assert.deepEqual(routeWorkspace(url, profile), { kind: "scoped", id: org });
    assert.equal(url.href, `${origin}${path}`);
    assert.deepEqual(route("/profile?memberPage=2"), { kind: "unscoped" });
    const platform = route("/workspace/platform/profile?portal=console", { ...profile, allow: () => true });
    assert.deepEqual(platform, { kind: "scoped", id: "platform" });
});

test("malformed, unsupported and ambiguous selectors never become unscoped", () => {
    for (const path of [
        "/workspace",
        "/workspace/not-a-uuid/profile",
        "/workspace/org%3Ainvalid/profile",
        "/workspace/platform/profile?workspace=platform",
        "/workspace/personal/profile?workspace=personal",
        "/profile?workspace=",
        "/profile?workspace=personal&workspace=personal",
        "/profile?workspace=not-a-uuid",
        "/other?workspace=personal",
    ]) {
        assert.deepEqual(route(path), { kind: "invalid" }, path);
    }
});

test("legacy raw UUID workspace selectors normalize consistently", () => {
    const raw = route(`/profile?workspace=${uuid}`);
    assert.equal(raw.kind, "redirect");
    assert.equal(raw.url.href, `${origin}/workspace/${uuid}/profile`);
    assert.equal(queryWorkspace(new URLSearchParams(`workspace=${uuid}`)), org);
    assert.equal(queryWorkspace(new URLSearchParams("workspace=org:invalid")), null);
});


test("console admin fetch adds the workspace prefix only to admin API requests", async () => {
    const baseUrl = "https://api.test";
    const calls = [];
    const fetchImpl = workspaceFetch(baseUrl, "console", "admin", async (url) => {
        calls.push(new URL(url).pathname);
        return Response.json({});
    });
    await fetchImpl(`${baseUrl}/v1/admin/users?page=2`);
    await fetchImpl(`${baseUrl}/v1/auth/me`);
    assert.deepEqual(calls, ["/v1/workspace/console/admin/users", "/v1/auth/me"]);
});
