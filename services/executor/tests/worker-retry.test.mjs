import test from "node:test";
import assert from "node:assert/strict";
import { isTransientNetworkError } from "../src/test-worker.mjs";

test("classifies boot-time and mid-flight network failures as transient", () => {
    assert.equal(isTransientNetworkError(new TypeError("fetch failed")), true);
    assert.equal(isTransientNetworkError(new Error("TypeError: fetch failed")), true);
    assert.equal(isTransientNetworkError(new Error("connect ECONNREFUSED 1.2.3.4:443")), true);
    assert.equal(isTransientNetworkError(new Error("getaddrinfo ENOTFOUND example.test")), true);
    assert.equal(isTransientNetworkError(new Error("This operation was aborted")), false);
    assert.equal(isTransientNetworkError(new Error("permission denied for function executor_heartbeat_node")), false);
});
