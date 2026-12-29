import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import test from "node:test";
import { describeEntitlement } from "@zentrix/package-api_client/entitlement";

registerHooks({
    resolve(specifier, context, nextResolve) {
        try {
            return nextResolve(specifier, context);
        } catch (error) {
            if (error.code === "ERR_MODULE_NOT_FOUND" && specifier.startsWith(".") && !extname(specifier)) {
                return nextResolve(`${specifier}.ts`, context);
            }
            throw error;
        }
    },
});

const { computePeriodEnd, daysUntil, effectiveStatus, hasFeature, isReadOnlyStatus, resolveEntitlement } =
    await import("../src/entitlements.ts");
const { getPaymentProvider, listPaymentProviders, manualProvider, registerPaymentProvider } =
    await import("../src/payments/provider.ts");

const plan = {
    code: "standard",
    name: "标准授权",
    tier: "standard",
    priceMonthlyCents: 4900,
    priceYearlyCents: 49000,
    currency: "CNY",
    seatLimit: 8,
    features: ["courses", "classes"],
    isPublic: true,
};

function subscription(overrides = {}) {
    return {
        id: "10000000-0000-0000-0000-000000000001",
        owner_type: "account",
        owner_id: "20000000-0000-0000-0000-000000000001",
        plan_code: "standard",
        status: "active",
        billing_cycle: "monthly",
        source: "manual",
        started_at: "2026-01-01T00:00:00.000Z",
        current_period_end: "2026-02-01T00:00:00.000Z",
        paused_remaining_days: null,
        cancel_at_period_end: false,
        ...overrides,
    };
}

test("only live open-ended grants display long-term validity", () => {
    const now = new Date("2026-01-15T00:00:00Z");
    const missing = resolveEntitlement(null, null, now);
    for (const status of ["unsubscribed", "expired", "unavailable"]) {
        const view = describeEntitlement({ ...missing, status });
        assert.equal(view.label, status === "unavailable" ? "暂时无法获取" : "未开通");
        assert.equal(view.hasPlan, false);
        assert.equal(view.expiry, "—");
    }
    const display = (overrides) => describeEntitlement(resolveEntitlement(subscription(overrides), plan, now));
    for (const status of ["trial", "expired", "cancelled", "paused", "active"]) {
        const view = display({ status, current_period_end: null });
        assert.equal(view.expiry, status === "active" ? "长期有效" : "—");
    }
    const expired = display({ current_period_end: "2026-01-01T00:00:00Z" });
    assert.equal(expired.label, "已到期");
    assert.match(expired.expiry, /2026/);
    assert.equal(expired.note, null);
    assert.equal(display({ status: "paused", paused_remaining_days: 5 }).expiry, "5 天");
});

test("effectiveStatus lazily expires trial and active subscriptions", () => {
    const now = new Date("2026-01-15T00:00:00.000Z");
    assert.equal(effectiveStatus(subscription({ current_period_end: "2026-02-01T00:00:00.000Z" }), now), "active");
    assert.equal(effectiveStatus(subscription({ current_period_end: "2026-01-01T00:00:00.000Z" }), now), "expired");
    assert.equal(
        effectiveStatus(subscription({ status: "trial", current_period_end: "2026-01-01T00:00:00.000Z" }), now),
        "expired"
    );
    assert.equal(
        effectiveStatus(subscription({ status: "paused", current_period_end: "2026-02-01T00:00:00.000Z" }), now),
        "paused"
    );
});

test("resolveEntitlement maps expired, cancelled and paused to read-only", () => {
    const now = new Date("2026-01-15T00:00:00.000Z");

    const active = resolveEntitlement(subscription(), plan, now);
    assert.equal(active.readOnly, false);
    assert.equal(active.status, "active");

    const expired = resolveEntitlement(subscription({ current_period_end: "2026-01-01T00:00:00.000Z" }), plan, now);
    assert.equal(expired.readOnly, true);
    assert.equal(expired.status, "expired");

    const cancelled = resolveEntitlement(subscription({ status: "cancelled" }), plan, now);
    assert.equal(cancelled.readOnly, true);

    const paused = resolveEntitlement(subscription({ status: "paused", paused_remaining_days: 10 }), plan, now);
    assert.equal(paused.readOnly, true);
});

test("resolveEntitlement fails closed without a subscription and keeps no-expiry manual grants active", () => {
    const now = new Date("2026-01-15T00:00:00.000Z");

    const missing = resolveEntitlement(null, null, now);
    assert.equal(missing.readOnly, true);
    assert.equal(missing.status, "unsubscribed");
    assert.equal(missing.planCode, null);
    assert.equal(missing.planName, null);
    assert.deepEqual(missing.features, []);

    const manual = resolveEntitlement(
        subscription({ billing_cycle: "manual", current_period_end: null, source: "legacy" }),
        plan,
        now
    );
    assert.equal(manual.readOnly, false);
    assert.equal(manual.currentPeriodEnd, null);
});

test("computePeriodEnd extends from the later of now and existing end", () => {
    const now = new Date("2026-01-15T00:00:00.000Z");
    assert.equal(
        computePeriodEnd("monthly", now, "2026-02-01T00:00:00.000Z"),
        new Date("2026-03-01T00:00:00.000Z").toISOString()
    );
    assert.equal(
        computePeriodEnd("monthly", now, "2026-01-01T00:00:00.000Z"),
        new Date("2026-02-15T00:00:00.000Z").toISOString()
    );
    assert.equal(computePeriodEnd("yearly", now, null), new Date("2027-01-15T00:00:00.000Z").toISOString());
    assert.equal(computePeriodEnd("manual", now, null), null);
});

test("daysUntil and read-only helper handle null and past values", () => {
    const now = new Date("2026-01-15T00:00:00.000Z");
    assert.equal(daysUntil(null, now), null);
    assert.equal(daysUntil("2026-01-25T00:00:00.000Z", now), 10);
    assert.equal(daysUntil("2026-01-01T00:00:00.000Z", now), 0);
    assert.equal(isReadOnlyStatus("active"), false);
    assert.equal(isReadOnlyStatus("paused"), true);
    assert.equal(hasFeature(resolveEntitlement(subscription(), plan, now), "courses"), true);
    assert.equal(hasFeature(resolveEntitlement(subscription(), plan, now), "audit_log"), false);
});

test("manual payment provider is the default and never accepts webhooks", async () => {
    assert.ok(listPaymentProviders().includes("manual"));
    assert.equal(getPaymentProvider("manual"), manualProvider);

    const order = await manualProvider.createOrder({
        orderId: "o1",
        userId: "u1",
        planCode: "standard",
        billingCycle: "monthly",
        amountCents: 4900,
        currency: "CNY",
    });
    assert.equal(order.status, "pending");
    assert.equal(order.externalOrderId, null);
    assert.match(order.instructions ?? "", /管理员/);

    assert.equal(await manualProvider.verifyWebhook("{}", new Headers()), false);
    await assert.rejects(() => manualProvider.parseWebhook("{}", new Headers()), /webhooks/);
    assert.deepEqual(await manualProvider.queryOrder("anything"), { status: "pending", paidAt: null });
    assert.throws(() => getPaymentProvider("unknown-provider"), /Unknown payment provider/);
});

test("new providers can be registered without touching business logic", async () => {
    registerPaymentProvider({
        name: "fake",
        async createOrder(input) {
            return {
                provider: "fake",
                externalOrderId: `ext-${input.orderId}`,
                status: "pending",
                checkoutUrl: "https://pay.example/checkout",
                instructions: null,
            };
        },
        async verifyWebhook() {
            return true;
        },
        async parseWebhook(rawBody) {
            const payload = JSON.parse(rawBody);
            return {
                eventId: payload.id,
                externalOrderId: payload.order,
                status: payload.status,
                paidAt: payload.paidAt ?? null,
            };
        },
        async queryOrder() {
            return { status: "paid", paidAt: "2026-01-15T00:00:00.000Z" };
        },
    });

    const provider = getPaymentProvider("fake");
    const order = await provider.createOrder({
        orderId: "o2",
        userId: "u1",
        planCode: "pro",
        billingCycle: "yearly",
        amountCents: 99000,
        currency: "CNY",
    });
    assert.equal(order.externalOrderId, "ext-o2");
    assert.equal(order.checkoutUrl, "https://pay.example/checkout");
    assert.equal(await provider.verifyWebhook("{}", new Headers()), true);
    const event = await provider.parseWebhook(JSON.stringify({ id: "e1", order: "ext-o2", status: "paid" }), new Headers());
    assert.deepEqual(event, { eventId: "e1", externalOrderId: "ext-o2", status: "paid", paidAt: null });
    assert.deepEqual(await provider.queryOrder("ext-o2"), { status: "paid", paidAt: "2026-01-15T00:00:00.000Z" });
});
