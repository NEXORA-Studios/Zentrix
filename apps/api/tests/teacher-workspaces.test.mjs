import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith(".") && !extname(specifier)) return nextResolve(`${specifier}.ts`, context);
        return nextResolve(specifier, context);
    },
});
const { classes, workspaces, createClass } = await import("../src/handlers/teacher.ts");
const { createApiClient } = await import("../../../packages/api_client/src/client.ts");
const teacher = "10000000-0000-4000-8000-000000000001";
const org = "20000000-0000-4000-8000-000000000001";
const personal = { workspaceType: "personal", organizationId: null };
const organization = { workspaceType: "organization", organizationId: org };
const fields = { name: "  Algebra  ", timezone: "Asia/Shanghai" };

test("workspace access is scoped to active memberships and matching live subscriptions after pause sync", async () => {
    for (const accountActive of [true, false]) {
        const calls = [];
        const admin = createClient("https://example.invalid", "fixture", {
            global: {
                async fetch(url, init) {
                    const { pathname, searchParams: params } = new URL(url);
                    const table = pathname.split("/").at(-1);
                    calls.push(table);
                    if (table === "server_sync_account_pause") {
                        assert.deepEqual(JSON.parse(init.body), { p_user: teacher });
                        return new Response(null, { status: 204 });
                    }
                    if (table === "organization_members") {
                        assert.equal(params.get("user_id"), `eq.${teacher}`);
                        assert.equal(params.get("removed_at"), "is.null");
                        assert.ok(params.get("select").includes("organizations!inner(name)"));
                        return Response.json(
                            [org, "expired", "paused", "none"].map((organization_id) => ({
                                organization_id,
                                organization: { name: organization_id },
                            }))
                        );
                    }
                    assert.equal(table, "subscriptions");
                    assert.equal(params.get("status"), "in.(active,trial)");
                    const end = params.get("or").match(/^\(current_period_end\.is\.null,current_period_end\.gt\.(.*)\)$/);
                    assert.ok(end && Math.abs(Date.parse(end[1]) - Date.now()) < 5000);
                    if (params.get("owner_type") === "eq.account") {
                        assert.equal(params.get("owner_id"), `eq.${teacher}`);
                        return Response.json(accountActive ? [{ owner_id: teacher }] : []);
                    }
                    assert.equal(params.get("owner_type"), "eq.organization");
                    assert.equal(params.get("owner_id"), `in.(${org},expired,paused,none)`);
                    return Response.json(accountActive ? [] : [{ owner_id: org }]);
                },
            },
        });
        const result = await workspaces({ principal: { profile: { user_id: teacher }, admin: () => admin } });
        assert.deepEqual(calls, ["server_sync_account_pause", "subscriptions", "organization_members", "subscriptions"]);
        assert.deepEqual(
            result.workspaces.map((w) => [w.organizationId, w.canCreate]),
            [
                [null, accountActive],
                [org, !accountActive],
                ["expired", false],
                ["paused", false],
                ["none", false],
            ]
        );
    }
});

test("API client sends the selected workspace to the authenticated create RPC, never global entitlement", async () => {
    const calls = [];
    const client = createApiClient({
        baseUrl: "https://api.example",
        getToken: () => "fixture",
        fetchImpl: async (url, init) => {
            const path = new URL(url).pathname;
            if (path === "/v1/teacher/workspaces") return Response.json({ workspaces: [personal, organization] });
            assert.equal(path, "/v1/teacher/classes");
            assert.equal(init.method, "POST");
            return Response.json(
                await createClass({
                    body: async () => JSON.parse(init.body),
                    principal: {
                        supabase: {
                            rpc: async (name, args) => {
                                assert.equal(name, "teacher_create_class");
                                calls.push(args);
                                return { data: "created" };
                            },
                        },
                    },
                })
            );
        },
    });
    for (const target of (await client.teacher.workspaces()).workspaces) {
        const { classId } = await client.teacher.createClass({ ...target, ...fields });
        assert.equal(classId, "created");
        assert.deepEqual(calls.at(-1), {
            p_name: "Algebra",
            p_timezone: fields.timezone,
            p_workspace_type: target.workspaceType,
            p_organization_id: target.organizationId,
        });
    }
});

test("reject missing or conflicting ownership and propagate stale subscription or membership decisions", async () => {
    for (const target of [
        {},
        { ...personal, organizationId: org },
        { ...organization, organizationId: null },
        { workspaceType: "legacy" },
    ]) {
        await assert.rejects(createClass({ body: async () => ({ ...fields, ...target }), principal: { supabase: {} } }), {
            code: "invalid_request",
        });
    }
    for (const [code, expected] of [
        ["55000", "conflict"],
        ["42501", "forbidden"],
    ]) {
        await assert.rejects(
            createClass({
                body: async () => ({ ...fields, ...organization }),
                principal: { supabase: { rpc: async () => ({ error: { code } }) } },
            }),
            { code: expected }
        );
    }
});

test("unscoped clients retain classes from valid teaching workspaces", async () => {
    const rows = ["legacy", "personal", "organization"].map((workspace_type) => ({
        classes: {
            id: workspace_type,
            name: workspace_type,
            workspace_type,
            organization_id: workspace_type === "organization" ? org : null,
            personal_owner_id: workspace_type === "personal" ? teacher : null,
        },
    }));
    const supabase = createClient("https://example.invalid", "fixture", {
        global: {
            async fetch(url) {
                const { pathname, searchParams } = new URL(url);
                if (pathname.endsWith("/class_teachers")) {
                    assert.equal(searchParams.get("teacher_id"), `eq.${teacher}`);
                    assert.equal(searchParams.has("organization_id"), false);
                    assert.match(searchParams.get("select"), /workspace_type,personal_owner_id,organization_id/);
                    return Response.json(rows);
                }
                if (pathname.endsWith("/organization_members")) {
                    assert.equal(searchParams.get("user_id"), `eq.${teacher}`);
                    assert.equal(searchParams.get("removed_at"), "is.null");
                    return Response.json([{ organization_id: org }]);
                }
                return Response.json([]);
            },
        },
    });
    const result = await classes({
        url: new URL("https://api.example/v1/teacher/classes"),
        principal: { profile: { user_id: teacher }, supabase, admin: () => supabase },
    });
    assert.deepEqual(
        result.classes.map((c) => [c.workspaceType, c.personalOwnerId, c.organizationId]),
        [
            ["legacy", null, null],
            ["personal", teacher, null],
            ["organization", null, org],
        ]
    );
});
