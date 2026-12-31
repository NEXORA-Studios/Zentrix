import assert from "node:assert/strict";
import test from "node:test";
import { createApiClient } from "../src/client.ts";

test("admin class client exposes the workspace creation payload and paginated query", async () => {
    const uuid = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const api = createApiClient({
        baseUrl: "https://example.invalid",
        async fetchImpl(input, init) {
            const url = new URL(input);
            assert.equal(url.pathname, "/v1/admin/classes");
            if (init.method === "GET") {
                assert.equal(url.searchParams.get("includeCreationTeachers"), "true");
                assert.equal(url.searchParams.get("classId"), uuid);
                assert.equal(url.searchParams.get("page"), "2");
                assert.equal(url.searchParams.get("pageSize"), "25");
                return Response.json({ creationTeachers: [], classes: [], pagination: { page: 2, pageSize: 25, total: 0 } });
            }
            assert.equal(init.method, "POST");
            assert.deepEqual(JSON.parse(init.body), {
                name: "Class A",
                timezone: "UTC",
                teacherId: "teacher-1",
                workspaceType: "organization",
                organizationId: uuid,
            });
            return Response.json({ status: "ok", classId: "class-1" });
        },
    });
    const list = await api.admin.classes({
        includeCreationTeachers: true,
        classId: uuid,
        page: 2,
        pageSize: 25,
    });
    assert.deepEqual(list.pagination, { page: 2, pageSize: 25, total: 0 });
    const created = await api.admin.createClass({
        name: "Class A",
        timezone: "UTC",
        teacherId: "teacher-1",
        workspaceType: "organization",
        organizationId: uuid,
    });
    assert.equal(created.classId, "class-1");
});
