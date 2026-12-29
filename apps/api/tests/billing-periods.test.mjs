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
const { addBillingPeriod, computePeriodEnd } = await import("../src/entitlements.ts");

for (const [cycle, from, expected] of [
    ["monthly", "2027-01-31", "2027-02-28"],
    ["monthly", "2028-01-31", "2028-02-29"],
    ["monthly", "2027-03-31", "2027-04-30"],
    ["monthly", "2027-04-30", "2027-05-30"],
    ["monthly", "2027-12-15", "2028-01-15"],
    ["yearly", "2028-02-29", "2029-02-28"],
    ["yearly", "2027-02-28", "2028-02-28"],
]) {
    test(`${cycle} ${from} -> ${expected} preserves UTC time`, () => {
        const time = "T23:59:59.987Z";
        const date = new Date(from + time);
        assert.equal(addBillingPeriod(date, cycle).toISOString(), expected + time);
        assert.equal(date.toISOString(), from + time);
    });
}

test("early renewal uses the existing end; paused renewal uses exact remaining time instead", () => {
    const now = new Date("2027-01-25T12:00:00Z");
    const expected = "2027-02-28T19:00:00.000Z";
    assert.equal(computePeriodEnd("monthly", now, "2027-01-31T19:00:00Z"), expected);
    const frozen = (6 * 24 + 7) * 3600000;
    assert.equal(computePeriodEnd("monthly", now, "2026-11-01T00:00:00Z", frozen), expected);
    assert.equal(computePeriodEnd("monthly", now, "2027-02-15T00:00:00Z", 0), "2027-02-25T12:00:00.000Z");
    assert.equal(computePeriodEnd("manual", now, null, frozen), null);
});
