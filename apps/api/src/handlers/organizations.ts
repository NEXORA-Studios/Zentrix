import type {
    AccountStatus,
    AdminOrganizationRow,
    AdminOrganizations,
    BillingCycle,
    OrgRequestView,
    OrganizationWorkbench,
    Plan,
    Role,
    SubscriptionStatus,
} from "@zentrix/api-client/types";
import type { SupabaseClient } from "@supabase/supabase-js";

import { authenticate } from "../auth";
import { effectiveStatus, isReadOnlyStatus, mapPlanRow, type PlanRow, type SubscriptionRow } from "../entitlements";
import { asRows, bool, errors, mapDbError, num, optionalText, text, uuid } from "../http";
import type { AuthedContext, PublicContext } from "../router";

const PLAN_COLUMNS = "code, name, tier, price_monthly_cents, price_yearly_cents, currency, seat_limit, features, is_public";
const SUBSCRIPTION_COLUMNS =
    "id, owner_type, owner_id, plan_code, status, billing_cycle, source, started_at, current_period_end, paused_remaining_days, pause_reason, cancel_at_period_end, created_at";

async function listPlans(admin: SupabaseClient): Promise<Plan[]> {
    const { data, error } = await admin.from("plans").select(PLAN_COLUMNS).order("code");
    if (error) throw mapDbError(error);
    return asRows<PlanRow>(data).map(mapPlanRow);
}

async function audit(
    admin: SupabaseClient,
    actorId: string,
    action: string,
    objectId: string,
    reason: string,
    details: Record<string, unknown>
) {
    const { error } = await admin.from("audit_events").insert({
        actor_id: actorId,
        action,
        object_type: "organization",
        object_id: objectId,
        result: "success",
        reason,
        details,
    });
    if (error) throw mapDbError(error);
}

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

export async function organizations(ctx: AuthedContext): Promise<AdminOrganizations> {
    const admin = ctx.principal.admin();
    const [orgResult, memberResult, planList, userResult, subResult, requestResult] = await Promise.all([
        admin
            .from("organizations")
            .select("id, name, seat_limit, billing_contact, created_at")
            .order("created_at", { ascending: false })
            .limit(200),
        admin.from("organization_members").select("organization_id, user_id, is_manager").is("removed_at", null).limit(2000),
        listPlans(admin),
        admin
            .from("profiles")
            .select("user_id, username, display_name, role, status")
            .order("created_at", { ascending: false })
            .limit(500),
        admin
            .from("subscriptions")
            .select(SUBSCRIPTION_COLUMNS)
            .eq("owner_type", "organization")
            .order("created_at", { ascending: false })
            .limit(300),
        admin
            .from("organization_requests")
            .select(
                "id, organization_id, requested_by, kind, requested_seat_limit, invoice_title, tax_id, contact_email, note, status, resolution_note, handled_at, created_at"
            )
            .order("created_at", { ascending: false })
            .limit(300),
    ]);
    if (orgResult.error) throw mapDbError(orgResult.error);
    if (memberResult.error) throw mapDbError(memberResult.error);
    if (userResult.error) throw mapDbError(userResult.error);
    if (subResult.error) throw mapDbError(subResult.error);
    if (requestResult.error) throw mapDbError(requestResult.error);

    const usersRaw = asRows<{
        user_id: string;
        username: string;
        display_name: string;
        role: string;
        status: string;
    }>(userResult.data);
    const usersByUserId = new Map(usersRaw.map((user) => [user.user_id, user]));
    const membersByOrg = new Map<string, { userId: string; isManager: boolean }[]>();
    for (const row of asRows<{ organization_id: string; user_id: string; is_manager: boolean | null }>(memberResult.data)) {
        const list = membersByOrg.get(row.organization_id) ?? [];
        list.push({ userId: row.user_id, isManager: Boolean(row.is_manager) });
        membersByOrg.set(row.organization_id, list);
    }

    const planNames = new Map(planList.map((plan) => [plan.code, plan.name]));
    const subsByOrg = new Map<string, SubscriptionRow[]>();
    for (const row of asRows<SubscriptionRow>(subResult.data)) {
        const list = subsByOrg.get(row.owner_id) ?? [];
        list.push(row);
        subsByOrg.set(row.owner_id, list);
    }
    const pick = (rows: SubscriptionRow[] | undefined): SubscriptionRow | null => {
        if (!rows?.length) return null;
        return rows.find((row) => ["trial", "active", "paused"].includes(row.status)) ?? rows[0] ?? null;
    };

    const organizationsRows: AdminOrganizationRow[] = asRows<{
        id: string;
        name: string;
        seat_limit: number | null;
        billing_contact: string | null;
        created_at: string;
    }>(orgResult.data).map((row) => {
        const memberRows = membersByOrg.get(row.id) ?? [];
        const memberIds = memberRows.map((member) => member.userId);
        const subscriptionRow = pick(subsByOrg.get(row.id));
        const status = subscriptionRow ? effectiveStatus(subscriptionRow) : null;
        return {
            id: row.id,
            name: row.name,
            seatLimit: row.seat_limit,
            billingContact: row.billing_contact ?? "",
            createdAt: row.created_at,
            seatsUsed: memberIds.length,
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
            members: memberRows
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
        users: usersRaw.slice(0, 300).map((user) => ({
            userId: user.user_id,
            username: user.username,
            displayName: user.display_name,
            role: user.role as Role,
            status: user.status as AccountStatus,
        })),
        requests: mapRequests(asRows<RequestRow>(requestResult.data), nameOf),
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

    const admin = ctx.principal.admin();
    const now = new Date().toISOString();
    if (organizationId) {
        const { data: existing, error: lookupError } = await admin
            .from("organizations")
            .select("id")
            .eq("id", organizationId)
            .maybeSingle();
        if (lookupError) throw mapDbError(lookupError);
        if (!existing) throw errors.notFound("Organization not found");
        const { error } = await admin
            .from("organizations")
            .update({ name, seat_limit: seatLimit, billing_contact: billingContact, updated_at: now })
            .eq("id", organizationId);
        if (error) throw mapDbError(error);
        await audit(admin, ctx.principal.profile.user_id, "organization_updated", organizationId, reason, {
            name,
            seat_limit: seatLimit,
            billing_contact: billingContact,
        });
        return { status: "ok" as const, organizationId };
    }

    const { data: inserted, error: insertError } = await admin
        .from("organizations")
        .insert({ name, seat_limit: seatLimit, billing_contact: billingContact })
        .select("id")
        .single();
    if (insertError) throw mapDbError(insertError);
    const newId = (inserted as { id: string }).id;
    await audit(admin, ctx.principal.profile.user_id, "organization_created", newId, reason, {
        name,
        seat_limit: seatLimit,
        billing_contact: billingContact,
    });
    return { status: "ok" as const, organizationId: newId };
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

export async function workbench(ctx: PublicContext): Promise<OrganizationWorkbench> {
    const principal = await authenticate(ctx.request, { allowPasswordChange: true });
    const admin = principal.admin();
    const userId = principal.profile.user_id;

    const { data: membershipRows, error: membershipError } = await admin
        .from("organization_members")
        .select("organization_id, is_manager, created_at")
        .eq("user_id", userId)
        .is("removed_at", null)
        .order("is_manager", { ascending: false })
        .order("created_at", { ascending: true })
        .limit(1);
    if (membershipError) throw mapDbError(membershipError);
    const membership = asRows<{ organization_id: string; is_manager: boolean | null }>(membershipRows)[0];
    if (!membership) {
        return { organization: null, isManager: false, members: [], requests: [] };
    }
    const organizationId = membership.organization_id;
    const isManager = Boolean(membership.is_manager);

    const [orgResult, memberResult, subResult, planList, requestResult] = await Promise.all([
        admin.from("organizations").select("id, name, seat_limit, billing_contact").eq("id", organizationId).maybeSingle(),
        admin
            .from("organization_members")
            .select("user_id, is_manager")
            .eq("organization_id", organizationId)
            .is("removed_at", null)
            .limit(2000),
        admin
            .from("subscriptions")
            .select(SUBSCRIPTION_COLUMNS)
            .eq("owner_type", "organization")
            .eq("owner_id", organizationId)
            .order("created_at", { ascending: false })
            .limit(50),
        listPlans(admin),
        admin
            .from("organization_requests")
            .select(
                "id, organization_id, requested_by, kind, requested_seat_limit, invoice_title, tax_id, contact_email, note, status, resolution_note, handled_at, created_at"
            )
            .eq("organization_id", organizationId)
            .order("created_at", { ascending: false })
            .limit(100),
    ]);
    if (orgResult.error) throw mapDbError(orgResult.error);
    if (memberResult.error) throw mapDbError(memberResult.error);
    if (subResult.error) throw mapDbError(subResult.error);
    if (requestResult.error) throw mapDbError(requestResult.error);

    const org = orgResult.data as {
        id: string;
        name: string;
        seat_limit: number | null;
        billing_contact: string | null;
    } | null;
    if (!org) return { organization: null, isManager: false, members: [], requests: [] };

    const memberRows = asRows<{ user_id: string; is_manager: boolean | null }>(memberResult.data);
    const memberIds = memberRows.map((row) => row.user_id);
    const { data: profileRows, error: profileError } = memberIds.length
        ? await admin.from("profiles").select("user_id, username, display_name, role, status").in("user_id", memberIds)
        : { data: [], error: null };
    if (profileError) throw mapDbError(profileError);
    const profileMap = new Map(
        asRows<{
            user_id: string;
            username: string;
            display_name: string;
            role: string;
            status: string;
        }>(profileRows).map((profile) => [profile.user_id, profile])
    );

    const planNames = new Map(planList.map((plan) => [plan.code, plan.name]));
    const subscriptions = asRows<SubscriptionRow>(subResult.data);
    const activeSubscription =
        subscriptions.find((row) => ["trial", "active", "paused"].includes(row.status)) ?? subscriptions[0] ?? null;
    const effective = activeSubscription ? effectiveStatus(activeSubscription) : null;

    const requestRows = asRows<RequestRow>(requestResult.data).filter((row) => isManager || row.requested_by === userId);

    return {
        organization: {
            id: org.id,
            name: org.name,
            seatLimit: org.seat_limit,
            billingContact: org.billing_contact ?? "",
            seatsUsed: memberRows.length,
            planCode: activeSubscription?.plan_code ?? null,
            planName: activeSubscription ? (planNames.get(activeSubscription.plan_code) ?? null) : null,
            status: effective,
            currentPeriodEnd: activeSubscription?.current_period_end ?? null,
            readOnly: effective ? isReadOnlyStatus(effective) : true,
        },
        isManager,
        members: memberRows
            .map((row) => {
                const profile = profileMap.get(row.user_id);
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

export async function createWorkbenchRequest(ctx: PublicContext) {
    const principal = await authenticate(ctx.request);
    const body = await ctx.body<{
        organizationId?: unknown;
        kind?: unknown;
        requestedSeatLimit?: unknown;
        invoiceTitle?: unknown;
        taxId?: unknown;
        contactEmail?: unknown;
        note?: unknown;
    }>();
    const organizationId = uuid(body.organizationId, "organizationId");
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
