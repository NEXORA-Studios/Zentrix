import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { transformSync } from "next/dist/build/swc/index.js";

// Node does not load TSX or Next's @/ alias. Compile just the local components for server rendering.
const require = createRequire(import.meta.url);
const hooks = registerHooks({
    resolve(specifier, context, next) {
        if (specifier.startsWith("@/")) {
            const ext = specifier.startsWith("@/components/") ? ".tsx" : ".ts";
            return next(fileURLToPath(new URL(`../${specifier.slice(2)}${ext}`, import.meta.url)), context);
        }
        if (context.parentURL?.includes("/apps/site/lib/") && specifier.startsWith("./")) {
            return next(`${specifier}.ts`, context);
        }
        return next(specifier, context);
    },
    load(url, context, next) {
        if (!/\.tsx?$/.test(url)) return next(url, context);
        const { code } = transformSync(readFileSync(new URL(url), "utf8"), {
            jsc: {
                parser: { syntax: "typescript", tsx: true },
                transform: { react: { runtime: "automatic" } },
                target: "es2022",
            },
            module: { type: "commonjs" },
        });
        return { format: "commonjs", source: code, shortCircuit: true };
    },
});
const { WorkspaceCard } = require("../components/workspace-card.tsx");
const { selectWorkspace, workspacePortalUrl } = require("../lib/workspaces.ts");
const { portalUrl } = require("../lib/portals.ts");
hooks.deregister();

const entitlement = {
    status: "active",
    planName: "团队版",
    subscriptionId: "sub",
    daysRemaining: null,
    currentPeriodEnd: null,
    seatsUsed: 3,
    seatLimit: 12,
};
const personal = {
    id: "personal",
    name: "个人",
    kind: "personal",
    portals: ["student"],
    entitlement: { ...entitlement, subscriptionId: null, status: "unsubscribed", readOnly: true },
};
const organization = {
    id: "org:1e5c017c-637d-4a25-9c9b-e32b770bf20e",
    name: "教学组",
    kind: "organization",
    portals: ["teacher", "admin"],
    entitlement,
    isManager: true,
};
const platform = { id: "platform", name: "运维", kind: "platform", portals: ["console"], entitlement: null };
const all = [personal, organization, platform];
function render(workspaces, requested, portal) {
    const selected = selectWorkspace(workspaces ?? [], requested, portal);
    return renderToStaticMarkup(createElement(WorkspaceCard, { workspaces, requested, portal, selected }));
}

test("only selected workspace portals are linked, with no-script selection and portal context", () => {
    const html = render(all, undefined, "teacher");
    assert.match(html, /aria-current="page"/);
    assert.match(html, /<nav[^>]+aria-label="选择工作空间"/);
    assert.match(html, /\/workspace\/personal\/profile\?portal=teacher#workspaces/);
    assert.doesNotMatch(html, /name="workspace"|[?&]workspace=/);
    assert.match(html, /已使用 3 \/ 12/);
    assert.doesNotMatch(html, /进入学员端|进入平台运维端/);
    for (const key of organization.portals) {
        const url = new URL(workspacePortalUrl(key, organization));
        assert.equal(url.origin, new URL(portalUrl(key)).origin);
        assert.equal(url.pathname, `/workspace/${organization.id.slice(4)}`);
        assert.equal(url.searchParams.has("workspace"), false);
        assert.ok(html.includes(`href="${url}"`));
    }
});

test("explicit personal selection overrides portal and retains read-only access without a plan", () => {
    const html = render(all, "personal", "teacher");
    assert.match(html, /暂无套餐/);
    assert.match(html, /只读/);
    assert.match(html, /\/workspace\/personal/);
    assert.doesNotMatch(html, /账号席位|进入教师端|到期时间/);
});

test("platform has an unmodified console link and no subscription", () => {
    const html = render(all, "platform");
    assert.ok(html.includes(`href="${portalUrl("console")}/workspace/console"`));
    assert.doesNotMatch(html, /授权状态|账号席位|暂无套餐|重试/);
});

test("invalid or ambiguous selection never falls back to another workspace", () => {
    for (const requested of ["", "org:deleted", ["personal", organization.id]]) {
        const html = render(all, requested, "teacher");
        assert.match(html, /所选工作空间已不可用/);
        assert.doesNotMatch(html, /进入教师端|aria-current="page"|账号席位/);
    }
});

test("empty list, no portals, non-manager and retry states are distinct", () => {
    assert.match(render([]), /暂无工作空间/);
    const html = render([{ ...organization, isManager: false, portals: [] }]);
    assert.match(html, /暂无应用入口/);
    assert.doesNotMatch(html, /账号席位|已使用 3/);
    assert.match(
        render(undefined, "personal", "student"),
        /href="\/workspace\/personal\/profile\?portal=student#workspaces"[^>]*>重试/
    );
    assert.match(render([{ ...personal, entitlement: { status: "unavailable" } }]), /暂时无法获取授权信息/);
});
