import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { splitApiWorkspacePath } from "@zentrix/package-api_client/workspace-path";

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith(".") && !extname(specifier)) return nextResolve(`${specifier}.ts`, context);
        return nextResolve(specifier, context);
    },
});
const { organizations, workbench, createWorkbenchRequest } = await import("../src/handlers/organizations.ts");
const { createApiClient } = await import("../../../packages/api_client/src/client.ts");

// Exercise the real Supabase query builder against a capped PostgREST fixture.
const smallId = "00000000-0000-4000-8000-000000000002";
const formerId = "00000000-0000-4000-8000-000000000003";
function fixture(omitCount = false, smallManager = false) {
    const orgs = [
        { id: "large", name: "Large", seat_limit: 3000 },
        { id: smallId, name: "Small", seat_limit: 8, billing_contact: "small@example.org" },
        { id: formerId, name: "Former", seat_limit: null },
    ];
    const members = Array.from({ length: 2101 }, (_, i) => ({
        organization_id: "large",
        user_id: `user-${i}`,
        is_manager: i === 0,
        removed_at: null,
    }));
    members.push(
        { organization_id: "large", user_id: "removed", removed_at: "2026-01-01" },
        { organization_id: smallId, user_id: "user-0", is_manager: smallManager, removed_at: null },
        { organization_id: formerId, user_id: "user-0", is_manager: true, removed_at: "2026-01-01" }
    );
    const calls = [];
    const admin = createClient("https://example.invalid", "fixture", {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
            async fetch(input, init) {
                const { pathname, searchParams: params } = new URL(input);
                const table = pathname.split("/").at(-1);
                calls.push(table);
                const columns = params.get("select");
                if (table === "organizations") {
                    assert.ok(columns.includes("active_members:organization_members(count)"));
                    assert.equal(params.get("active_members.removed_at"), "is.null");
                    const counted = orgs.map((org) => ({
                        ...org,
                        active_members: omitCount
                            ? []
                            : [{ count: members.filter((m) => m.organization_id === org.id && !m.removed_at).length }],
                    }));
                    return Response.json(
                        params.has("id") ? counted.find((org) => `eq.${org.id}` === params.get("id")) : counted
                    );
                }
                if (table === "organization_members") {
                    assert.equal(params.get("removed_at"), "is.null");
                    const rows = members.filter(
                        (m) =>
                            !m.removed_at &&
                            ["organization_id", "user_id"].every(
                                (key) => !params.has(key) || params.get(key) === `eq.${m[key]}`
                            )
                    );
                    const limit = Math.min(1000, Number(params.get("limit")));
                    if (params.has("user_id")) {
                        assert.equal(params.get("order"), "is_manager.desc,created_at.asc,organization_id.asc");
                        assert.ok(columns.includes("organization:organizations!inner(name)"));
                        const start = Number(params.get("offset"));
                        const choices = rows.slice(start, start + limit).map((m) => ({
                            ...m,
                            organization: orgs.find((org) => org.id === m.organization_id),
                        }));
                        return Response.json(choices, {
                            headers: { "Content-Range": `${start}-${start + choices.length - 1}/${rows.length}` },
                        });
                    }
                    if (!params.has("organization_id")) {
                        const offset = Number(params.get("offset") ?? 0);
                        return Response.json(rows.slice(offset, offset + limit));
                    }
                    if (params.get("organization_id")?.startsWith("in.(")) {
                        const ids = params
                            .get("organization_id")
                            .slice(4, -1)
                            .split(",");
                        const offset = Number(params.get("offset") ?? 0);
                        return Response.json(
                            rows.filter((row) => ids.includes(row.organization_id)).slice(offset, offset + limit)
                        );
                    }
                    assert.match(new Headers(init.headers).get("Prefer"), /count=exact/);
                    assert.ok(columns.includes("profile:profiles!inner("));
                    assert.equal(params.get("order"), "created_at.desc,user_id.asc");
                    const offset = Number(params.get("offset"));
                    const filter = params.get("profile.or");
                    const match = filter?.match(/^\(username\.ilike\."%(.*)%",display_name\.ilike\."%\1%"\)$/);
                    if (filter) assert.ok(match, filter);
                    const term = (match?.[1] ?? "").toLowerCase().replace(/\\\\([%_*])/g, "$1");
                    const filtered = rows
                        .map((m) => ({
                            ...m,
                            profile: {
                                user_id: m.user_id,
                                username: m.user_id,
                                display_name: Number(m.user_id.split("-")[1]) < 30 ? "甲组 & A_1" : "乙组",
                            },
                        }))
                        .filter(({ profile }) =>
                            [profile.username, profile.display_name].some((s) => s.toLowerCase().includes(term))
                        )
                        .sort((a, b) => a.user_id.localeCompare(b.user_id));
                    if (offset && offset >= filtered.length) return Response.json({ code: "PGRST103" }, { status: 416 });
                    const page = filtered.slice(offset, offset + limit);
                    const range = page.length ? `${offset}-${offset + page.length - 1}` : "*";
                    return Response.json(page, {
                        headers: { "Content-Range": `${range}/${omitCount ? "*" : filtered.length}` },
                    });
                }
                if (table === "organization_requests" && params.has("organization_id")) {
                    assert.ok(columns.includes("requester:profiles!requested_by("));
                    const organization_id = params.get("organization_id").slice(3);
                    assert.equal(params.get("requested_by"), organization_id === smallId && !smallManager ? "eq.user-0" : null);
                    const requests = [
                        { organization_id, requested_by: "user-0", requester: { display_name: "Manager" } },
                        { organization_id, requested_by: "other", requester: { display_name: "Other" } },
                    ];
                    return Response.json(
                        requests.filter(
                            (r) => !params.has("requested_by") || `eq.${r.requested_by}` === params.get("requested_by")
                        )
                    );
                }
                assert.ok(["plans", "profiles", "subscriptions", "organization_requests"].includes(table));
                return Response.json([]);
            },
        },
    });
    const ctx = {
        url: new URL("https://api.example/v1/organization/workbench"),
        principal: { admin: () => admin, profile: { user_id: "user-0" } },
    };
    const client = createApiClient({
        baseUrl: "https://api.example",
        getToken: () => "fixture",
        fetchImpl: async (url) => {
            const endpoint = new URL(url);
            const scope = splitApiWorkspacePath(endpoint.pathname);
            assert.equal(scope ? `/v1${scope.path}` : endpoint.pathname, ctx.url.pathname);
            assert.equal(endpoint.searchParams.has("organizationId"), false);
            return Response.json(await workbench({ ...ctx, url: endpoint, workspace: scope?.id }));
        },
    });
    return { ctx, calls, client, members };
}

test("console counts active seats per organization even beyond the shared preview and profile caps", async () => {
    const { ctx, calls } = fixture();
    const result = await organizations(ctx);
    assert.deepEqual(
        result.organizations.map((org) => [org.id, org.seatsUsed, org.seatLimit]),
        [
            ["large", 2101, 3000],
            [smallId, 1, 8],
            [formerId, 0, null],
        ]
    );
    assert.ok(calls.includes("organizations"));
    assert.ok(calls.includes("organization_members"));
});

test("workbench counts only the selected organization's active members, not its preview", async () => {
    const { ctx, calls } = fixture();
    const result = await workbench(ctx);
    assert.equal(result.organization.id, "large");
    assert.equal(result.organization.seatsUsed, 2101);
    assert.equal(result.organization.seatLimit, 3000);
    assert.equal(result.members.length, 25);
    assert.deepEqual(result.memberPagination, { page: 1, pageSize: 25, query: "", total: 2101 });
    assert.equal(result.members[0].isManager, true);
    assert.equal(calls.length, 6);
});

test("workbench reaches the last member beyond both legacy caps and recovers an obsolete page", async () => {
    const { client } = fixture();
    const last = await client.organization.workbench({ memberPage: 85 });
    assert.equal(last.members.length, 1);
    assert.equal(last.memberPagination.page, 85);
    assert.equal(last.requests[0].requestedByName, "Manager");
    const reset = await client.organization.workbench({ memberPage: 86 });
    assert.equal(reset.memberPagination.page, 1);
    assert.equal(reset.members.length, 25);
});

test("display-name search survives paging without altering seats, skipping or repeating tied members", async () => {
    const { client } = fixture();
    const memberQuery = "甲组 & A_1";
    const first = await client.organization.workbench({ memberQuery });
    const second = await client.organization.workbench({ memberQuery, memberPage: 2 });
    assert.equal(first.members.length, 25);
    assert.equal(second.members.length, 5);
    assert.deepEqual(second.memberPagination, { page: 2, pageSize: 25, total: 30, query: memberQuery });
    assert.equal(new Set([...first.members, ...second.members].map((row) => row.userId)).size, 30);
    assert.equal(second.organization.seatsUsed, 2101);
});

test("username search excludes removed members and returns a true zero count", async () => {
    const { client } = fixture();
    const found = await client.organization.workbench({ memberQuery: " USER-2100 " });
    assert.deepEqual(
        found.members.map((row) => row.userId),
        ["user-2100"]
    );
    const empty = await client.organization.workbench({ memberQuery: "removed" });
    assert.deepEqual(empty.members, []);
    assert.equal(empty.memberPagination.total, 0);
    assert.equal(empty.organization.seatsUsed, 2101);
});

test("switching resets member search and uses the selected membership, seats, billing and request visibility", async () => {
    const { client } = fixture();
    const first = await client.organization.workbench({ memberQuery: "user-", memberPage: 2 });
    assert.equal(first.isManager, true);
    assert.equal(first.requests.length, 2);
    assert.deepEqual(first.organizations, [
        { id: "large", name: "Large", isManager: true },
        { id: smallId, name: "Small", isManager: false },
    ]);
    const switched = await client.organization.workbench({ organizationId: smallId });
    assert.equal(switched.organization.id, smallId);
    assert.equal(switched.isManager, false);
    assert.equal(switched.organization.seatsUsed, 1);
    assert.equal(switched.organization.seatLimit, 8);
    assert.equal(switched.organization.billingContact, "small@example.org");
    assert.deepEqual(switched.memberPagination, { page: 1, pageSize: 25, query: "", total: 1 });
    assert.deepEqual(
        switched.members.map((m) => [m.userId, m.isManager]),
        [["user-0", false]]
    );
    assert.deepEqual(
        switched.requests.map((r) => [r.organizationId, r.requestedByName]),
        [[smallId, "Manager"]]
    );
});

test("search and next page stay in a non-default organization", async () => {
    const { client, members } = fixture();
    for (let i = 1; i <= 26; i++) members.push({ organization_id: smallId, user_id: `small-${i}`, removed_at: null });
    const options = { organizationId: smallId, memberQuery: "small-" };
    const first = await client.organization.workbench(options);
    const next = await client.organization.workbench({ ...options, memberPage: 2 });
    assert.equal(first.members.length, 25);
    assert.equal(next.organization.id, smallId);
    assert.equal(next.organization.seatsUsed, 27);
    assert.equal(next.members.length, 1);
    assert.match(next.members[0].userId, /^small-/);
    assert.deepEqual(next.memberPagination, { page: 2, pageSize: 25, query: "small-", total: 26 });
});

test("former or unrelated memberships cannot fall back to the default organization", async () => {
    const { ctx, calls } = fixture();
    for (const id of [formerId, "00000000-0000-4000-8000-000000000004"]) {
        ctx.url.searchParams.set("organizationId", id);
        await assert.rejects(workbench(ctx), { code: "forbidden" });
    }
    assert.deepEqual(calls, ["organization_members", "organization_members"]);
});

test("both purchase and invoice use the selected manager organization in the authenticated RPC", async () => {
    const { ctx, client } = fixture(false, true);
    const selected = await client.organization.workbench({ organizationId: smallId });
    assert.equal(selected.isManager, true);
    for (const body of [
        { kind: "seat_purchase", requestedSeatLimit: 20 },
        { kind: "invoice", invoiceTitle: "Small", contactEmail: selected.organization.billingContact },
    ]) {
        ctx.principal.supabase = {
            rpc: async (name, args) => {
                assert.equal(name, "organization_manager_create_request");
                assert.equal(args.p_organization_id, smallId);
                assert.equal(args.p_kind, body.kind);
                return { data: "request" };
            },
        };
        const result = await createWorkbenchRequest({
            ...ctx,
            body: async () => ({ ...body, organizationId: selected.organization.id }),
        });
        assert.equal(result.requestId, "request");
    }
});

test("neither handler silently substitutes a truncated list for an unavailable count", async () => {
    for (const handler of [organizations, workbench]) {
        await assert.rejects(handler(fixture(true).ctx), /组织席位统计不可用/);
    }
});
