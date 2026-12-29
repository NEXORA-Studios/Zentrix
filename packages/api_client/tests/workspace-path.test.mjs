import assert from "node:assert/strict";
import test from "node:test";
import { queryWorkspace, routeWorkspace } from "../src/workspace-proxy.ts";

const uuid = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const org = `org:${uuid}`;
const origin = "https://example.test";
const portal = { root: "/portal", legacy: queryWorkspace, allow: (id) => id !== "platform" };
const route = (path, options = portal) => routeWorkspace(new URL(path, origin), options);

test("legacy bookmarks and workspace roots redirect, retaining non-selector parameters", () => {
    const legacy = route(`/portal/grading/detail?workspace=${encodeURIComponent(org)}&page=2&tag=a&tag=b#pending`);
    assert.equal(legacy.kind, "redirect");
    assert.equal(legacy.url.href, `${origin}/workspace/${uuid}/portal/grading/detail?page=2&tag=a&tag=b#pending`);
    const root = route(`/workspace/${uuid}?page=2`);
    assert.equal(root.kind, "redirect");
    assert.equal(root.url.href, `${origin}/workspace/${uuid}/portal?page=2`);
});

test("scoped routes expose only the path-derived workspace and leave the request URL intact", () => {
    const path = `/workspace/${uuid}/portal/courses/abc?memberQuery=Lee`;
    const url = new URL(path, origin);
    assert.deepEqual(routeWorkspace(url, portal), { kind: "scoped", id: org });
    assert.equal(url.href, `${origin}${path}`);
    assert.deepEqual(route("/portal?memberPage=2"), { kind: "unscoped" });
    const profile = route("/workspace/platform/profile?portal=console", { ...portal, root: "/profile", allow: () => true });
    assert.deepEqual(profile, { kind: "scoped", id: "platform" });
});

test("malformed, unsupported and ambiguous selectors never become unscoped", () => {
    for (const path of [
        "/workspace",
        "/workspace/not-a-uuid/portal",
        "/workspace/org%3Ainvalid/portal",
        "/workspace/platform/portal",
        "/workspace/personal/profile",
        "/workspace/personal/portal?workspace=personal",
        "/portal?workspace=",
        "/portal?workspace=personal&workspace=personal",
        "/portal?workspace=not-a-uuid",
        "/other?workspace=personal",
    ]) {
        assert.deepEqual(route(path), { kind: "invalid" }, path);
    }
});
