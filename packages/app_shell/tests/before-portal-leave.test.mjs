import assert from "node:assert/strict";
import test from "node:test";
import { canLeavePortal } from "../src/components/portal/before-portal-leave.ts";

test("portal navigation and sign-out proceed unless a listener cancels", () => {
    const target = new EventTarget();
    assert.ok(canLeavePortal(target));
    assert.ok(canLeavePortal(target, "sign-out"));
    const received = [];
    target.addEventListener("zentrix:before-portal-leave", (event) => {
        assert.ok(event.cancelable);
        received.push(event instanceof CustomEvent ? event.detail : "navigation");
        event.preventDefault();
    });
    assert.equal(canLeavePortal(target), false);
    assert.equal(canLeavePortal(target, "sign-out"), false);
    assert.deepEqual(received, ["navigation", "sign-out"]);
});
