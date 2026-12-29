import test from "node:test";
import assert from "node:assert/strict";
import { workspaceDisabledReason, workspaceOptions } from "../src/entitlement.ts";

test("workspace banner distinguishes expired, missing and unavailable grants", () => {
    assert.equal(workspaceDisabledReason("expired"), "授权已到期");
    assert.equal(workspaceDisabledReason({ status: "expired", subscriptionId: null }), "当前工作空间尚未开通授权");
    assert.equal(workspaceDisabledReason("paused"), "授权已暂停");
    assert.equal(workspaceDisabledReason(null), "暂时无法获取授权信息，请稍后重试");
    assert.equal(workspaceDisabledReason({ status: "active" }), "");
});

const a = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const b = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const directory = [
    {
        id: "personal",
        kind: "personal",
        name: "个人工作空间",
        portals: ["teacher"],
        entitlement: { status: "unsubscribed", readOnly: true },
    },
    {
        id: `org:${a}`,
        kind: "organization",
        name: "甲",
        portals: ["teacher", "admin"],
        isManager: true,
        entitlement: { status: "expired", subscriptionId: "a", planName: "组织专业版", readOnly: true },
    },
    {
        id: `org:${b}`,
        kind: "organization",
        name: "乙",
        portals: ["student", "admin"],
        isManager: false,
        entitlement: { status: "unavailable", readOnly: true },
    },
    { id: "platform", kind: "platform", name: "运维", portals: ["console"], entitlement: null },
];

test("sidebar choices follow portal grants and expose only display fields", () => {
    assert.deepEqual(workspaceOptions(directory, "teacher"), [
        { id: "personal", name: "个人工作空间", subtitle: "未开通", href: "/workspace/personal/portal" },
        { id: `org:${a}`, name: "甲", subtitle: "组织专业版 · 只读", href: `/workspace/${a}/portal` },
    ]);
    assert.deepEqual(workspaceOptions(directory, "student"), [
        { id: `org:${b}`, name: "乙", subtitle: "暂时无法获取", href: `/workspace/${b}/portal` },
    ]);
});

test("admin sidebar requires both admin portal and organization management", () => {
    assert.deepEqual(
        workspaceOptions(directory, "admin").map(({ id }) => id),
        [`org:${a}`]
    );
    assert.deepEqual(workspaceOptions([{ ...directory[1], portals: ["teacher"] }], "admin"), []);
});
