import assert from "node:assert/strict";
import test from "node:test";
import { createApiClient } from "../src/client.ts";

test("role activation forwards the disclosure and returns the server trial outcome", async () => {
    const confirmation = '{"userId":"fixture","preview":{"class_name":"Robotics"}}';
    const pendingRoles = [
        { role: "student", detail: "Robotics", confirmation },
        { role: "student", detail: "Preview unavailable", previewUnavailable: true },
    ];
    const api = createApiClient({
        baseUrl: "https://example.invalid",
        async fetchImpl(input, init) {
            if (init.method === "GET") {
                assert.equal(new URL(input).pathname, "/v1/roles/me");
                return Response.json({ activeRoles: [], pendingRoles });
            }
            assert.equal(new URL(input).pathname, "/v1/roles/activate");
            const body = JSON.parse(init.body);
            if (body.role === "student") {
                assert.deepEqual(body, { role: "student", confirmation });
                return Response.json({ status: "activated", role: "student" });
            }
            assert.deepEqual(body, { role: "teacher" });
            return Response.json({ status: "activated", role: "teacher", trialExpiresAt: null });
        },
    });
    assert.deepEqual((await api.roles.me()).pendingRoles, pendingRoles);
    assert.deepEqual(await api.roles.activate({ role: "student", confirmation }), { status: "activated", role: "student" });
    assert.deepEqual(await api.roles.activate({ role: "teacher" }), {
        status: "activated",
        role: "teacher",
        trialExpiresAt: null,
    });
});
