import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import test from "node:test";

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith(".") && !extname(specifier)) return nextResolve(`${specifier}.ts`, context);
        return nextResolve(specifier, context);
    },
});
const { loadEntitlement, resolveEntitlement } = await import("../src/entitlements.ts");

const trial = {
    id: "personal",
    owner_type: "account",
    owner_id: "teacher",
    plan_code: "standard",
    status: "trial",
    source: "trial",
    billing_cycle: "manual",
    current_period_end: "2027-01-05T00:00:00Z",
    cancel_at_period_end: false,
};

test("paused days stay frozen after the original end date", () => {
    const result = resolveEntitlement(
        { ...trial, status: "paused", pause_reason: "org", paused_remaining_days: 3 },
        null,
        new Date("2027-02-01T00:00:00Z")
    );
    assert.equal(result.daysRemaining, 3);
    assert.equal(result.readOnly, true);
});

test("API uses the reconciled trial and counts its personal seats", async () => {
    const admin = {
        rpc(name, args) {
            assert.equal(name, "server_effective_subscription");
            assert.deepEqual(args, { p_user: "teacher" });
            return {
                maybeSingle: () => ({ data: { ...trial, current_period_end: new Date(Date.now() + 172800000).toISOString() } }),
            };
        },
        from(table) {
            assert.ok(["plans", "subscription_members"].includes(table));
            return {
                select() {
                    return this;
                },
                eq() {
                    return this;
                },
                maybeSingle: () => ({ data: null }),
                is: () => ({ count: 3 }),
            };
        },
    };
    const result = await loadEntitlement(admin, "teacher");
    assert.equal(result.status, "trial");
    assert.equal(result.daysRemaining, 2);
    assert.equal(result.seatsUsed, 3);
    assert.equal(result.readOnly, false);
});

test("a failed lifecycle RPC cannot grant writable legacy access", async (t) => {
    t.mock.method(console, "error", () => {});
    const admin = { rpc: () => ({ maybeSingle: () => ({ error: { code: "PGRST202" } }) }) };
    const result = await loadEntitlement(admin, "teacher");
    assert.equal(result.readOnly, true);
    assert.equal(result.status, "unavailable");
});
