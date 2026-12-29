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
const { loadEntitlement } = await import("../src/entitlements.ts");

function client({ org = true, status = "active", contract = { data: { seat_limit: 5000 } }, usage = { count: 3245 } } = {}) {
    const calls = [];
    const subscription = {
        id: "subscription",
        owner_id: "owner",
        owner_type: org ? "organization" : "account",
        plan_code: org ? "org_pro" : "standard",
        status,
        current_period_end: null,
    };
    return {
        calls,
        rpc: () => ({ maybeSingle: () => ({ data: subscription }) }),
        from(table) {
            calls.push(table);
            return {
                select(columns, options) {
                    if (table.endsWith("_members")) {
                        assert.equal(columns, "user_id");
                        assert.deepEqual(options, { count: "exact", head: true });
                    }
                    if (table === "organizations") assert.equal(columns, "seat_limit");
                    return this;
                },
                eq(column, value) {
                    if (table === "organizations") assert.deepEqual([column, value], ["id", "owner"]);
                    if (table.endsWith("_members")) {
                        assert.deepEqual(
                            [column, value],
                            org ? ["organization_id", "owner"] : ["subscription_id", "subscription"]
                        );
                    }
                    return this;
                },
                is(column, value) {
                    assert.deepEqual([column, value], ["removed_at", null]);
                    if (usage instanceof Error) throw usage;
                    return usage;
                },
                maybeSingle() {
                    if (table === "plans")
                        return { data: { code: subscription.plan_code, seat_limit: 8, features: ["courses"] } };
                    if (contract instanceof Error) throw contract;
                    return contract;
                },
            };
        },
    };
}

test("personal seats use the plan and subscription, including an exact zero", async () => {
    const admin = client({ org: false, usage: { count: 0 } });
    const result = await loadEntitlement(admin, "student");
    assert.deepEqual(admin.calls, ["plans", "subscription_members"]);
    assert.equal(result.seatLimit, 8);
    assert.equal(result.seatsUsed, 0);
    assert.ok(!result.seatStatsUnavailable);
});

for (const limit of [5000, null]) {
    test(`organization contract ${limit ?? "unlimited"} overrides plan and counts beyond page size`, async () => {
        const admin = client({ contract: { data: { seat_limit: limit } } });
        const result = await loadEntitlement(admin, "teacher");
        assert.deepEqual(admin.calls.sort(), ["organization_members", "organizations", "plans"]);
        assert.equal(result.seatLimit, limit);
        assert.equal(result.seatsUsed, 3245);
        assert.ok(!result.seatStatsUnavailable);
    });
}

test("failed or missing seat data never changes access, status, features or the successful statistic", async (t) => {
    t.mock.method(console, "error", () => {});
    for (const status of ["active", "paused", "expired"]) {
        for (const failure of [{ error: { code: "failed" } }, new Error("network"), { data: null, count: null }]) {
            for (const options of [{ contract: failure }, { usage: failure }, { org: false, usage: failure }]) {
                const result = await loadEntitlement(client({ status, ...options }), "teacher");
                assert.equal(result.seatStatsUnavailable, true);
                assert.equal(result.status, status);
                assert.equal(result.readOnly, status !== "active");
                assert.deepEqual(result.features, ["courses"]);
                if (options.contract) assert.equal(result.seatsUsed, 3245);
                else assert.equal(result.seatLimit, options.org === false ? 8 : 5000);
            }
        }
    }
});
