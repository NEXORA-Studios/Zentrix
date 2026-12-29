import assert from "node:assert/strict";
import test from "node:test";

import { matchPortalMenu } from "../src/components/portal/match-portal-menu.ts";

const home = { label: "工作台", value: "/portal?workspace=org%3A12345678-1234-4321-abcd-123456789abc" };
const classes = { label: "班级", value: "/portal/classes?workspace=personal&tab=all#list" };

test("exact menu match ignores the query and fragment without changing the link", () => {
    const { current, isDetailRoute } = matchPortalMenu([home, classes], "/portal/classes");
    assert.equal(current?.value, "/portal/classes?workspace=personal&tab=all#list");
    assert.equal(isDetailRoute, false);
});

test("detail links select the longest path, not the longest URL", () => {
    const match = matchPortalMenu([home, classes], "/portal/classes/42/lessons/1");
    assert.deepEqual(match, { current: classes, isDetailRoute: true });
});

test("legacy links still match exact paths and descendants but not sibling prefixes", () => {
    const entry = { label: "课程", value: "/portal/course" };
    assert.deepEqual(matchPortalMenu([entry], entry.value), { current: entry, isDetailRoute: false });
    assert.deepEqual(matchPortalMenu([entry], "/portal/course/42"), { current: entry, isDetailRoute: true });
    assert.deepEqual(matchPortalMenu([entry], "/portal/courses"), { current: undefined, isDetailRoute: false });
});
