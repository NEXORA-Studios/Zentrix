import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import { env } from "node:process";
import test from "node:test";

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (context.parentURL?.endsWith(".ts") && specifier.startsWith(".") && !extname(specifier))
            return nextResolve(`${specifier}.ts`, context);
        return nextResolve(specifier, context);
    },
});
const { dispatch } = await import("../src/router.ts");
const { authenticate } = await import("../src/auth.ts");
const { requireWorkspace } = await import("../src/handlers/workspaces.ts");
const { createApiClient } = await import("../../../packages/api_client/src/client.ts");

Object.assign(env, {
    SUPABASE_URL: "https://example.invalid",
    SUPABASE_PUBLISHABLE_KEY: "fixture",
    SUPABASE_SERVICE_ROLE_KEY: "fixture-service",
});
const key = (i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const user = key(0);
const member = (i, is_manager = false) => ({ organization_id: key(i), is_manager, organization: { name: `Org ${i}` } });
const classroom = (i) => ({ classroom: { organization_id: key(i), workspace_type: "organization", personal_owner_id: null } });
const grant = (owner_id, overrides = {}) => ({
    id: `subscription-${owner_id}`,
    owner_id,
    owner_type: "organization",
    plan_code: "test",
    status: "active",
    plan: { name: "Plan", seat_limit: 9, features: [] },
    current_period_end: null,
    billing_cycle: "manual",
    source: "manual",
    cancel_at_period_end: false,
    ...overrides,
});
const url = `https://api.invalid/v1/auth/workspaces?user_id=${key(99)}`;
const request = () => new Request(url, { headers: { Authorization: "Bearer caller" } });

function fixture(t, options = {}) {
    const calls = [];
    const { roles = [], members = [], teaching = [], learning = [], subscriptions = [], seats = [], fail } = options;
    t.mock.method(globalThis, "fetch", async (input, init) => {
        const { pathname, searchParams: p } = new URL(input);
        const table = pathname.split("/").at(-1);
        calls.push({ table, p, body: init.body });
        const page = (rows) => Response.json(rows.slice(+p.get("offset"), +p.get("offset") + +p.get("limit")));
        if (table === fail || (table === "subscriptions" && p.get("owner_type") === `eq.${fail}`)) {
            return Response.json({ message: "fixture failure" }, { status: 400 });
        }
        switch (table) {
            case "get_my_profile":
                return Response.json([{ user_id: user, role: "admin", roles, status: "active" }]);
            case "server_sync_account_pause":
                return new Response(null, { status: 204 });
            case "server_effective_subscription":
                return Response.json([grant(key(99))]);
            case "organization_members":
                return page(
                    members.filter((m) => !p.has("organization_id") || p.get("organization_id") === `eq.${m.organization_id}`)
                );
            case "class_memberships":
                return page(learning);
            case "class_teachers":
                return page(teaching);
            case "subscriptions": {
                if (p.has("seat.user_id")) return page(seats);
                return page(
                    subscriptions.filter(
                        (row) => p.get("owner_type") === `eq.${row.owner_type}` && p.get("owner_id").includes(row.owner_id)
                    )
                );
            }
            case "subscription_members":
                return new Response(null, { headers: { "content-range": "*/2" } });
            case "organizations":
                return page([{ id: key(1), seat_limit: 123, active_members: [{ count: 13 }] }]);
            default:
                throw new Error(`Unexpected ${table}`);
        }
    });
    const api = createApiClient({
        baseUrl: "https://api.invalid",
        getToken: () => "caller",
        fetchImpl: (input, init) => {
            assert.equal(input, "https://api.invalid/v1/auth/workspaces");
            assert.equal(new Headers(init.headers).get("authorization"), "Bearer caller");
            return dispatch(new Request(url, init), ["auth", "workspaces"]);
        },
    });
    return { calls, read: () => api.auth.workspaces() };
}

test("auth is mandatory; an unactivated primary role is not an entry and no subscription stays read-only", async (t) => {
    const { calls, read } = fixture(t, { members: [member(1, true)] });
    assert.equal((await dispatch(new Request(url), ["auth", "workspaces"])).status, 401);
    assert.equal(calls.length, 0);
    const { workspaces } = await read();
    assert.deepEqual(
        workspaces.map((w) => [w.id, w.portals, w.entitlement.status, w.entitlement.readOnly]),
        [
            ["personal", [], "unsubscribed", true],
            [`org:${key(1)}`, [], "unsubscribed", true],
        ]
    );
    assert.ok(!calls.some((c) => c.table === "organizations"));
});

test("caller-only directory isolates live, expired, unassigned, managed, teaching and platform scopes", async (t) => {
    const { calls, read } = fixture(t, {
        roles: ["admin", "student", "teacher", "console"],
        members: [member(1, true), member(2), member(3), member(4)],
        learning: [classroom(2), classroom(99)],
        teaching: [classroom(3)],
        subscriptions: [
            grant(user, { owner_type: "account", status: "paused", pause_reason: "org", paused_remaining_days: 8 }),
            grant(key(1)),
            grant(key(2), { current_period_end: "2000-01-01" }),
            grant(key(99)),
        ],
    });
    const { workspaces } = await read();
    assert.deepEqual(
        workspaces.map((w) => [w.id, w.portals, w.entitlement?.status]),
        [
            ["personal", ["student", "teacher"], "paused"],
            [`org:${key(1)}`, ["teacher", "admin"], "active"],
            [`org:${key(2)}`, ["student"], "expired"],
            [`org:${key(3)}`, ["teacher"], "unsubscribed"],
            [`org:${key(4)}`, [], "unsubscribed"],
            ["platform", ["console"], undefined],
        ]
    );
    assert.equal(workspaces[5].entitlement, null);
    assert.equal(workspaces[0].entitlement.daysRemaining, 8);
    assert.equal(workspaces[0].entitlement.seatsUsed, 2);
    assert.equal(workspaces[1].entitlement.seatsUsed, 13);
    assert.equal(workspaces[1].entitlement.seatLimit, 123);
    assert.equal(workspaces[2].entitlement.seatLimit, null);
    assert.equal(workspaces[2].entitlement.seatStatsUnavailable, true);
    assert.equal(calls.find((c) => c.table === "organizations").p.get("id"), `in.(${key(1)})`);
    assert.deepEqual(JSON.parse(calls.find((c) => c.table === "server_sync_account_pause").body), { p_user: user });
    for (const [table, field] of [
        ["organization_members", "user_id"],
        ["class_memberships", "student_id"],
        ["class_teachers", "teacher_id"],
    ]) {
        const { p } = calls.find((c) => c.table === table);
        assert.equal(p.get(field), `eq.${user}`);
        if (table !== "class_teachers") assert.equal(p.get("removed_at"), "is.null");
    }
});

test("failed lookup is unavailable, never a missing subscription or a grant borrowed from another scope", async (t) => {
    for (const fail of ["server_sync_account_pause", "account", "organization"]) {
        await t.test(fail, async (t) => {
            t.mock.method(console, "error", () => {});
            const { read } = fixture(t, { fail, roles: ["teacher"], members: [member(1)], subscriptions: [grant(key(1))] });
            const { workspaces } = await read();
            const target = workspaces[fail === "organization" ? 1 : 0];
            assert.equal(target.entitlement.status, "unavailable");
            assert.equal(target.entitlement.readOnly, true);
            assert.deepEqual(workspaces[1].portals, fail === "organization" ? [] : ["teacher"]);
        });
    }
});

test("paged memberships and subscription history retain the last live grant without per-organization reads", async (t) => {
    const { read, calls } = fixture(t, {
        members: Array.from({ length: 101 }, (_, i) => member(i + 1)),
        roles: ["teacher"],
        subscriptions: [
            ...Array.from({ length: 101 }, () => grant(key(1), { status: "expired" })),
            grant(key(1)),
            grant(key(101)),
        ],
    });
    const { workspaces } = await read();
    assert.equal(workspaces.length, 102);
    assert.deepEqual(workspaces[1].portals, ["teacher"]);
    assert.deepEqual(workspaces.at(-1).portals, ["teacher"]);
    assert.equal(calls.filter((c) => c.p.get("owner_type") === "eq.organization").length, 3);
});

test("legacy learning requires both an assigned teacher and a current seat, not the global grant", async (t) => {
    const { calls, read } = fixture(t, {
        roles: ["student"],
        learning: [{ classroom: { organization_id: null, workspace_type: "legacy", personal_owner_id: null } }],
        teaching: [{ teacher_id: key(9) }],
        seats: [grant(key(8), { owner_type: "account" }), grant(key(9), { owner_type: "account", status: "expired" })],
    });
    const {
        workspaces: [workspace],
    } = await read();
    assert.deepEqual(workspace.portals, ["student"]);
    assert.equal(workspace.entitlement.status, "expired");
    assert.equal(workspace.entitlement.subscriptionId, `subscription-${key(9)}`);
    const { p } = calls.find((c) => c.table === "class_teachers");
    assert.equal(p.get("classroom.workspace_type"), "eq.legacy");
    assert.equal(p.get("classroom.class_memberships.student_id"), `eq.${user}`);
    assert.equal(p.get("classroom.class_memberships.removed_at"), "is.null");
});

test("requireWorkspace rejects fallback and personal student seats cannot authorize teaching or other spaces", async (t) => {
    const { calls, read } = fixture(t, {
        roles: ["student", "teacher"],
        members: [member(1)],
        learning: [{ classroom: { organization_id: null, workspace_type: "personal", personal_owner_id: key(7) } }],
        seats: [grant(key(8), { owner_type: "account" }), grant(key(7), { owner_type: "account" })],
    });
    const ctx = { principal: await authenticate(request()) };
    const { workspaces } = await read();
    assert.equal(workspaces[0].entitlement.subscriptionId, `subscription-${key(7)}`);
    const student = await requireWorkspace(ctx, "personal", "student");
    assert.equal(student.entitlement.readOnly, false);
    assert.equal(student.entitlement.seatStatsUnavailable, true);
    const seat = calls.find((c) => c.p.has("seat.user_id"));
    assert.equal(seat.p.get("seat.user_id"), `eq.${user}`);
    assert.equal(seat.p.get("seat.removed_at"), "is.null");
    assert.equal((await requireWorkspace(ctx, "personal", "teacher")).entitlement.status, "unsubscribed");
    await assert.rejects(requireWorkspace(ctx, `org:${key(1)}`, "student"), { status: 403 });
    await assert.rejects(requireWorkspace(ctx, `org:${key(2)}`, "teacher"), { status: 403 });
    await assert.rejects(requireWorkspace(ctx, "org:bad", "teacher"), { status: 400 });
    await assert.rejects(requireWorkspace(ctx, "platform", "console"), { status: 403 });
});
