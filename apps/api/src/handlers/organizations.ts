import type {
    AccountStatus,
    AdminOrganizationRow,
    AdminOrganizations,
    BillingCycle,
    OrgRequestView,
    OrganizationWorkbench,
    Role,
    SubscriptionStatus,
} from "@zentrix/package-api_client/types";
import type { SupabaseClient } from "@supabase/supabase-js";

import { effectiveStatus, isReadOnlyStatus, type SubscriptionRow } from "../entitlements";
import { asRows, bool, errors, mapDbError, num, optionalText, text, uuid } from "../http";
import { collectPages, pageRequest, paginationMeta } from "../pagination";
import { listPlans } from "../plans";
import type { AuthedContext } from "../router";

const SUBSCRIPTION_COLUMNS =
    "id, owner_type, owner_id, plan_code, status, billing_cycle, source, started_at, current_period_end, paused_remaining_days, pause_reason, cancel_at_period_end, created_at";

interface RequestRow {
    id: string;
    organization_id: string;
    requested_by: string;
    kind: string;
    requested_seat_limit: number | null;
    invoice_title: string | null;
    tax_id: string | null;
    contact_email: string | null;
    note: string | null;
    status: string;
    resolution_note: string | null;
    handled_at: string | null;
    created_at: string;
}

function mapRequests(rows: RequestRow[], nameOf: (userId: string) => string | null): OrgRequestView[] {
    return rows.map((row) => ({
        id: row.id,
        organizationId: row.organization_id,
        kind: row.kind as OrgRequestView["kind"],
        requestedSeatLimit: row.requested_seat_limit,
        invoiceTitle: row.invoice_title,
        taxId: row.tax_id,
        contactEmail: row.contact_email,
        note: row.note ?? "",
        status: row.status as OrgRequestView["status"],
        resolutionNote: row.resolution_note,
        requestedByName: nameOf(row.requested_by),
        handledAt: row.handled_at,
        createdAt: row.created_at,
    }));
}

function exactMemberCount(count: number | null | undefined): number {
    if (count == null || !Number.isSafeInteger(count) || count < 0) throw errors.internal("组织席位统计不可用");
    return count;
}

export async function organizations(ctx: AuthedContext): Promise<AdminOrganizations> {
    const admin = ctx.principal.admin();
    const organizationIdParam = ctx.url.searchParams.get("organizationId");
    const organizationId = organizationIdParam ? uuid(organizationIdParam, "organizationId") : undefined;
    const page = pageRequest(ctx.url);
    const requestPage = pageRequest(ctx.url, {
        pageParam: "requestPage",
        pageSizeParam: "requestPageSize",
        defaultPageSize: 25,
    });

    let orgQuery = admin
        .from("organizations")
        // Count active members per organization, independently of the shared preview page.
        .select("id, name, seat_limit, billing_contact, created_at, active_members:organization_members(count)", {
            count: "exact",
        })
        .is("active_members.removed_at", null)
        .order("created_at", { ascending: false })
        .order("id")
        .range(page.offset, page.offset + page.pageSize - 1);
    if (organizationId) orgQuery = orgQuery.eq("id", organizationId);

    const [orgResult, planList, userResult] = await Promise.all([
        orgQuery,
        listPlans(admin),
        collectPages<{
            user_id: string;
            username: string;
            display_name: string;
            role: string;
            status: string;
        }>((from, to) =>
            admin
                .from("profiles")
                .select("user_id, username, display_name, role, status")
                .order("created_at", { ascending: false })
                .order("user_id")
                .range(from, to)
        ),
    ]);
    if (orgResult.error) throw mapDbError(orgResult.error);

    const orgRows = asRows<{
        id: string;
        name: string;
        seat_limit: number | null;
        billing_contact: string | null;
        created_at: string;
        active_members: { count: number }[];
    }>(orgResult.data);
    const orgIds = orgRows.map((row) => row.id);
    const [memberRows, subRows, requestResult] = await Promise.all([
        orgIds.length
            ? collectPages<{ organization_id: string; user_id: string; is_manager: boolean | null }>((from, to) =>
                  admin
                      .from("organization_members")
                      .select("organization_id, user_id, is_manager")
                      .in("organization_id", orgIds)
                      .is("removed_at", null)
                      .order("organization_id")
                      .order("user_id")
                      .range(from, to)
              )
            : Promise.resolve([]),
        orgIds.length
            ? collectPages<SubscriptionRow>((from, to) =>
                  admin
                      .from("subscriptions")
                      .select(SUBSCRIPTION_COLUMNS)
                      .in("owner_id", orgIds)
                      .eq("owner_type", "organization")
                      .order("created_at", { ascending: false })
                      .order("id")
                      .range(from, to)
              )
            : Promise.resolve([]),
        (() => {
            let requestQuery = admin
                .from("organization_requests")
                .select(
                    "id, organization_id, requested_by, kind, requested_seat_limit, invoice_title, tax_id, contact_email, note, status, resolution_note, handled_at, created_at",
                    { count: "exact" }
                )
                .order("created_at", { ascending: false })
                .order("id")
                .range(requestPage.offset, requestPage.offset + requestPage.pageSize - 1);
            if (organizationId) requestQuery = requestQuery.eq("organization_id", organizationId);
            return requestQuery;
        })(),
    ]);

    const usersRaw = userResult;
    const usersByUserId = new Map(usersRaw.map((user) => [user.user_id, user]));
    const membersByOrg = new Map<string, { userId: string; isManager: boolean }[]>();
    for (const row of memberRows) {
        const list = membersByOrg.get(row.organization_id) ?? [];
        list.push({ userId: row.user_id, isManager: Boolean(row.is_manager) });
        membersByOrg.set(row.organization_id, list);
    }

    const planNames = new Map(planList.map((plan) => [plan.code, plan.name]));
    const subsByOrg = new Map<string, SubscriptionRow[]>();
    for (const row of subRows) {
        const list = subsByOrg.get(row.owner_id) ?? [];
        list.push(row);
        subsByOrg.set(row.owner_id, list);
    }
    const pick = (rows: SubscriptionRow[] | undefined): SubscriptionRow | null => {
        if (!rows?.length) return null;
        return rows.find((row) => ["trial", "active", "paused"].includes(row.status)) ?? rows[0] ?? null;
    };

    const organizationsRows: AdminOrganizationRow[] = orgRows.map((row) => {
        const memberRowsForOrg = membersByOrg.get(row.id) ?? [];
        const subscriptionRow = pick(subsByOrg.get(row.id));
        const status = subscriptionRow ? effectiveStatus(subscriptionRow) : null;
        return {
            id: row.id,
            name: row.name,
            seatLimit: row.seat_limit,
            billingContact: row.billing_contact ?? "",
            createdAt: row.created_at,
            seatsUsed: exactMemberCount(row.active_members?.[0]?.count),
            subscription: subscriptionRow
                ? {
                      planCode: subscriptionRow.plan_code,
                      planName: planNames.get(subscriptionRow.plan_code) ?? subscriptionRow.plan_code,
                      status: status as SubscriptionStatus,
                      storedStatus: subscriptionRow.status,
                      billingCycle: subscriptionRow.billing_cycle as BillingCycle,
                      currentPeriodEnd: subscriptionRow.current_period_end,
                      readOnly: status ? isReadOnlyStatus(status) : true,
                  }
                : null,
            members: memberRowsForOrg
                .map((member) => {
                    const user = usersByUserId.get(member.userId);
                    if (!user) return null;
                    return {
                        userId: user.user_id,
                        username: user.username,
                        displayName: user.display_name,
                        role: user.role as Role,
                        status: user.status as AccountStatus,
                        isManager: member.isManager,
                    };
                })
                .filter((member): member is NonNullable<typeof member> => Boolean(member)),
        };
    });

    const nameOf = (userId: string) => {
        const user = usersByUserId.get(userId);
        return user ? user.display_name || user.username : null;
    };

    return {
        organizations: organizationsRows,
        plans: planList,
        users: usersRaw.map((user) => ({
            userId: user.user_id,
            username: user.username,
            displayName: user.display_name,
            role: user.role as Role,
            status: user.status as AccountStatus,
        })),
        requests: mapRequests(asRows<RequestRow>(requestResult.data), nameOf),
        pagination: paginationMeta(page, orgResult.count),
        requestPagination: paginationMeta(requestPage, requestResult.count),
    };
}

export async function saveOrganization(ctx: AuthedContext) {
    const body = await ctx.body<{
        organizationId?: unknown;
        name?: unknown;
        seatLimit?: unknown;
        billingContact?: unknown;
        reason?: unknown;
    }>();
    const name = text(body.name, "name", { max: 120 });
    const reason = text(body.reason, "reason", { max: 2000 });
    const billingContact = optionalText(body.billingContact, "billingContact", { max: 200 });
    const seatLimit =
        body.seatLimit === null || body.seatLimit === undefined || body.seatLimit === ""
            ? null
            : num(body.seatLimit, "seatLimit", { min: 1, max: 100000, integer: true });
    const organizationId =
        body.organizationId === null || body.organizationId === undefined || body.organizationId === ""
            ? null
            : uuid(body.organizationId, "organizationId");

    const { data, error } = await ctx.principal.admin().rpc("server_save_organization", {
        p_actor: ctx.principal.profile.user_id,
        p_id: organizationId,
        p_name: name,
        p_seats: seatLimit,
        p_contact: billingContact ?? "",
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const, organizationId: data as string };
}

export async function setOrganizationMember(ctx: AuthedContext) {
    const organizationId = uuid(ctx.params.organizationId, "organizationId");
    const body = await ctx.body<{ userId?: unknown; assign?: unknown; reason?: unknown }>();
    const userId = uuid(body.userId, "userId");
    const assign = bool(body.assign, "assign");
    const reason = text(body.reason, "reason", { max: 2000 });

    const { error } = await ctx.principal.supabase.rpc("admin_set_organization_member", {
        p_org_id: organizationId,
        p_user_id: userId,
        p_assign: assign,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function setOrganizationManager(ctx: AuthedContext) {
    const organizationId = uuid(ctx.params.organizationId, "organizationId");
    const body = await ctx.body<{ userId?: unknown; isManager?: unknown; reason?: unknown }>();
    const userId = uuid(body.userId, "userId");
    const isManager = bool(body.isManager, "isManager");
    const reason = text(body.reason, "reason", { max: 2000 });
    const { error } = await ctx.principal.supabase.rpc("admin_set_organization_manager", {
        p_org_id: organizationId,
        p_user_id: userId,
        p_is_manager: isManager,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

export async function resolveOrganizationRequest(ctx: AuthedContext) {
    const requestId = uuid(ctx.params.requestId, "requestId");
    const body = await ctx.body<{ approve?: unknown; note?: unknown }>();
    const approve = bool(body.approve, "approve");
    const note =
        body.note === null || body.note === undefined || body.note === ""
            ? null
            : optionalText(body.note, "note", { max: 2000 });
    const { error } = await ctx.principal.supabase.rpc("admin_resolve_organization_request", {
        p_request_id: requestId,
        p_approve: approve,
        p_note: note,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

async function workbenchOrganizations(admin: SupabaseClient, userId: string): Promise<OrganizationWorkbench["organizations"]> {
    const choices: OrganizationWorkbench["organizations"] = [];
    // Read beyond the PostgREST row cap without an organization lookup per membership.
    for (;;) {
        const { data, count, error } = await admin
            .from("organization_members")
            .select("organization_id, is_manager, organization:organizations!inner(name)", { count: "exact" })
            .eq("user_id", userId)
            .is("removed_at", null)
            .order("is_manager", { ascending: false })
            .order("created_at", { ascending: true })
            .order("organization_id")
            .range(choices.length, choices.length + 199);
        if (error) throw mapDbError(error);
        const rows = asRows<{ organization_id: string; is_manager: boolean; organization: { name: string } }>(data);
        for (const row of rows) {
            choices.push({ id: row.organization_id, name: row.organization.name, isManager: row.is_manager });
        }
        if (!rows.length || choices.length >= exactMemberCount(count)) return choices;
    }
}

export async function workbench(ctx: AuthedContext): Promise<OrganizationWorkbench> {
    const principal = ctx.principal;
    const admin = principal.admin();
    const userId = principal.profile.user_id;
    const query = (ctx.url.searchParams.get("memberQuery") ?? "").trim().slice(0, 80);
    const requestedPage = Number(ctx.url.searchParams.get("memberPage"));
    const pageSize = 25;
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1000000 ? requestedPage : 1;
    const selectedId = ctx.workspace
        ? ctx.workspace.slice(4)
        : ctx.url.searchParams.has("organizationId")
          ? uuid(ctx.url.searchParams.get("organizationId"), "organizationId").toLowerCase()
          : null;
    const choices = await workbenchOrganizations(admin, userId);
    const empty = {
        organizations: choices,
        organization: null,
        isManager: false,
        memberPagination: { page: 1, pageSize, query, total: 0 },
        members: [],
        requests: [],
    };

    const membership = selectedId ? choices.find((choice) => choice.id === selectedId) : choices[0];
    if (selectedId && !membership) throw errors.forbidden("当前账号不是该组织的有效成员");
    if (!membership) return empty;
    const { id: organizationId, isManager } = membership;

    const fetchMembers = (pageNumber: number) => {
        const offset = (pageNumber - 1) * pageSize;
        const members = admin
            .from("organization_members")
            .select("user_id, is_manager, profile:profiles!inner(user_id, username, display_name, role, status)", {
                count: "exact",
            })
            .eq("organization_id", organizationId)
            .is("removed_at", null);
        if (query) {
            // Quote the PostgREST OR operands and escape LIKE wildcards in literal search text.
            const literal = query.replace(/[\\%_*]/g, "\\$&").replace(/["\\]/g, "\\$&");
            members.or(`username.ilike."%${literal}%",display_name.ilike."%${literal}%"`, { referencedTable: "profile" });
        }
        return members
            .order("created_at", { ascending: false })
            .order("user_id")
            .range(offset, offset + pageSize - 1);
    };
    const loadRequests = () =>
        collectPages<RequestRow & { requester: { username: string; display_name: string } | null }>((from, to) => {
            let query = admin
                .from("organization_requests")
                .select(
                    "id, organization_id, requested_by, kind, requested_seat_limit, invoice_title, tax_id, contact_email, note, status, resolution_note, handled_at, created_at, requester:profiles!requested_by(username, display_name)"
                )
                .eq("organization_id", organizationId);
            if (!isManager) query = query.eq("requested_by", userId);
            return query.order("created_at", { ascending: false }).order("id").range(from, to);
        });
    const [orgResult, initialMembers, subResult, planList, requestResult] = await Promise.all([
        admin
            .from("organizations")
            .select("id, name, seat_limit, billing_contact, active_members:organization_members(count)")
            .eq("id", organizationId)
            .is("active_members.removed_at", null)
            .maybeSingle(),
        fetchMembers(page),
        admin
            .from("subscriptions")
            .select(SUBSCRIPTION_COLUMNS)
            .eq("owner_type", "organization")
            .eq("owner_id", organizationId)
            .order("created_at", { ascending: false })
            .limit(50),
        listPlans(admin),
        loadRequests(),
    ]);
    if (orgResult.error) throw mapDbError(orgResult.error);
    // A removal can invalidate a bookmarked last page (PostgREST returns HTTP 416).
    const resetPage = page > 1 && (initialMembers.error?.code === "PGRST103" || initialMembers.data?.length === 0);
    const memberResult = resetPage ? await fetchMembers(1) : initialMembers;
    if (memberResult.error) throw mapDbError(memberResult.error);
    if (subResult.error) throw mapDbError(subResult.error);

    const org = orgResult.data as {
        id: string;
        name: string;
        seat_limit: number | null;
        billing_contact: string | null;
        active_members: { count: number }[];
    } | null;
    if (!org) return empty;

    const memberRows = asRows<{
        user_id: string;
        is_manager: boolean | null;
        profile: {
            user_id: string;
            username: string;
            display_name: string;
            role: string;
            status: string;
        } | null;
    }>(memberResult.data);

    const planNames = new Map(planList.map((plan) => [plan.code, plan.name]));
    const subscriptions = asRows<SubscriptionRow>(subResult.data);
    const activeSubscription =
        subscriptions.find((row) => ["trial", "active", "paused"].includes(row.status)) ?? subscriptions[0] ?? null;
    const effective = activeSubscription ? effectiveStatus(activeSubscription) : null;

    const requestRows = requestResult.filter((row) => isManager || row.requested_by === userId);
    const profileMap = new Map(requestRows.map((row) => [row.requested_by, row.requester]));

    return {
        organizations: choices,
        organization: {
            id: org.id,
            name: org.name,
            seatLimit: org.seat_limit,
            billingContact: org.billing_contact ?? "",
            seatsUsed: exactMemberCount(org.active_members?.[0]?.count),
            planCode: activeSubscription?.plan_code ?? null,
            planName: activeSubscription ? (planNames.get(activeSubscription.plan_code) ?? null) : null,
            status: effective,
            currentPeriodEnd: activeSubscription?.current_period_end ?? null,
            readOnly: effective ? isReadOnlyStatus(effective) : true,
        },
        isManager,
        memberPagination: { page: resetPage ? 1 : page, pageSize, query, total: exactMemberCount(memberResult.count) },
        members: memberRows
            .map((row) => {
                const profile = row.profile;
                if (!profile) return null;
                return {
                    userId: profile.user_id,
                    username: profile.username,
                    displayName: profile.display_name,
                    role: profile.role as Role,
                    status: profile.status as AccountStatus,
                    isManager: Boolean(row.is_manager),
                };
            })
            .filter((member): member is NonNullable<typeof member> => Boolean(member)),
        requests: mapRequests(requestRows, (uid) => {
            const profile = profileMap.get(uid);
            return profile ? profile.display_name || profile.username : null;
        }),
    };
}

export async function createWorkbenchRequest(ctx: AuthedContext) {
    const principal = ctx.principal;
    const body = await ctx.body<{
        organizationId?: unknown;
        kind?: unknown;
        requestedSeatLimit?: unknown;
        invoiceTitle?: unknown;
        taxId?: unknown;
        contactEmail?: unknown;
        note?: unknown;
    }>();
    const organizationId = uuid(body.organizationId, "organizationId").toLowerCase();
    if (ctx.workspace !== undefined && ctx.workspace !== `org:${organizationId}`)
        throw errors.forbidden("申请必须归属当前工作空间");
    if (body.kind !== "seat_purchase" && body.kind !== "invoice") {
        throw errors.invalid("kind must be seat_purchase or invoice");
    }
    const kind = body.kind;
    const note =
        body.note === undefined || body.note === null || body.note === "" ? "" : optionalText(body.note, "note", { max: 2000 });

    let requestedSeatLimit: number | null = null;
    let invoiceTitle: string | null = null;
    let taxId: string | null = null;
    let contactEmail: string | null = null;

    if (kind === "seat_purchase") {
        requestedSeatLimit = num(body.requestedSeatLimit, "requestedSeatLimit", {
            min: 1,
            max: 100000,
            integer: true,
        });
    } else {
        invoiceTitle = text(body.invoiceTitle, "invoiceTitle", { max: 180 });
        taxId =
            body.taxId === undefined || body.taxId === null || body.taxId === ""
                ? null
                : optionalText(body.taxId, "taxId", { max: 80 });
        contactEmail = text(body.contactEmail, "contactEmail", { max: 254 }).toLowerCase();
    }

    const { data, error } = await principal.supabase.rpc("organization_manager_create_request", {
        p_organization_id: organizationId,
        p_kind: kind,
        p_requested_seat_limit: requestedSeatLimit,
        p_invoice_title: invoiceTitle,
        p_tax_id: taxId,
        p_contact_email: contactEmail,
        p_note: note,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const, requestId: String(data) };
}
