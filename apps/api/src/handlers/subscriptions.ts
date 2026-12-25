import type {
    AdminSubscriptionRow,
    AdminSubscriptions,
    BillingCycle,
    CreateSubscriptionOrderResult,
    EntitlementResult,
    MyOrdersResult,
    PaymentOrder,
    Plan,
} from "@zentrix/package-api_client/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { authenticate } from "../auth";
import {
    computePeriodEnd,
    daysUntil,
    effectiveStatus,
    isReadOnlyStatus,
    LIVE_SUBSCRIPTION_STATUSES,
    loadEntitlement,
    mapPlanRow,
    type PlanRow,
    type SubscriptionRow,
} from "../entitlements";
import { asRows, errors, isoOrNull, mapDbError, text, uuid } from "../http";
import { getPaymentProvider } from "../payments/provider";
import type { AuthedContext, PublicContext } from "../router";
import { serviceClient } from "../supabase";

interface OrderRow {
    id: string;
    user_id: string;
    plan_code: string;
    billing_cycle: BillingCycle;
    provider: string;
    external_order_id: string | null;
    amount_cents: number;
    currency: string;
    status: "pending" | "paid" | "cancelled";
    paid_at: string | null;
    created_at: string;
}

const SUBSCRIPTION_COLUMNS =
    "id, owner_type, owner_id, plan_code, status, billing_cycle, source, started_at, current_period_end, paused_remaining_days, cancel_at_period_end, created_at";
const PLAN_COLUMNS = "code, name, tier, price_monthly_cents, price_yearly_cents, currency, seat_limit, features, is_public";
const ORDER_COLUMNS =
    "id, user_id, plan_code, billing_cycle, provider, external_order_id, amount_cents, currency, status, paid_at, created_at";

function mapOrderRow(row: OrderRow, planName?: string, username?: string): PaymentOrder {
    return {
        id: row.id,
        userId: row.user_id,
        username,
        planCode: row.plan_code,
        planName,
        billingCycle: row.billing_cycle,
        provider: row.provider,
        externalOrderId: row.external_order_id,
        amountCents: row.amount_cents,
        currency: row.currency,
        status: row.status,
        createdAt: row.created_at,
        paidAt: row.paid_at,
    };
}

async function listPlans(admin: SupabaseClient): Promise<Plan[]> {
    const { data, error } = await admin.from("plans").select(PLAN_COLUMNS).order("code");
    if (error) throw mapDbError(error);
    return asRows<PlanRow>(data).map(mapPlanRow);
}

async function recordAudit(
    admin: SupabaseClient,
    entry: {
        actorId: string | null;
        action: string;
        objectType: string;
        objectId: string | null;
        reason: string | null;
        details?: Record<string, unknown>;
    }
) {
    const { error } = await admin.from("audit_events").insert({
        actor_id: entry.actorId,
        action: entry.action,
        object_type: entry.objectType,
        object_id: entry.objectId,
        result: "success",
        reason: entry.reason,
        details: entry.details ?? {},
    });
    if (error) throw mapDbError(error);
}

/* ---------------------------------------------------------------- 用户侧 */

export async function plans(ctx: PublicContext) {
    const list = await listPlans(serviceClient());
    return { plans: list.filter((plan) => plan.isPublic) };
}

export async function entitlementsMe(ctx: PublicContext): Promise<EntitlementResult> {
    const principal = await authenticate(ctx.request, { allowPasswordChange: true });
    return { entitlement: await loadEntitlement(principal.admin(), principal.profile.user_id) };
}

export async function myOrders(ctx: PublicContext): Promise<MyOrdersResult> {
    const principal = await authenticate(ctx.request);
    const admin = principal.admin();
    const [{ data, error }, { data: planData }] = await Promise.all([
        admin
            .from("payment_orders")
            .select(ORDER_COLUMNS)
            .eq("user_id", principal.profile.user_id)
            .order("created_at", { ascending: false })
            .limit(50),
        admin.from("plans").select("code, name"),
    ]);
    if (error) throw mapDbError(error);
    const planNames = new Map(asRows<{ code: string; name: string }>(planData).map((plan) => [plan.code, plan.name]));
    return {
        orders: asRows<OrderRow>(data).map((row) => mapOrderRow(row, planNames.get(row.plan_code))),
    };
}

export async function createOrder(ctx: PublicContext): Promise<CreateSubscriptionOrderResult> {
    const principal = await authenticate(ctx.request);
    const body = await ctx.body<{ planCode?: unknown; billingCycle?: unknown }>();
    const planCode = text(body.planCode, "planCode", { max: 40 });
    if (body.billingCycle !== "monthly" && body.billingCycle !== "yearly") {
        throw errors.invalid("billingCycle must be monthly or yearly");
    }
    const billingCycle = body.billingCycle;
    const admin = principal.admin();

    const { data: planData, error: planError } = await admin
        .from("plans")
        .select(PLAN_COLUMNS)
        .eq("code", planCode)
        .maybeSingle();
    if (planError) throw mapDbError(planError);
    if (!planData) throw errors.notFound("Plan not found");
    const plan = mapPlanRow(planData as PlanRow);
    const amountCents = billingCycle === "monthly" ? plan.priceMonthlyCents : plan.priceYearlyCents;
    if (!plan.isPublic || amountCents === null || amountCents === undefined) {
        throw errors.invalid("Plan is not available for self-service orders");
    }

    const providerName = process.env.ZENTRIX_PAYMENT_PROVIDER?.trim() || "manual";
    const provider = getPaymentProvider(providerName);

    const { data: inserted, error: insertError } = await admin
        .from("payment_orders")
        .insert({
            user_id: principal.profile.user_id,
            plan_code: planCode,
            billing_cycle: billingCycle,
            provider: provider.name,
            amount_cents: amountCents,
            currency: plan.currency,
            status: "pending",
        })
        .select(ORDER_COLUMNS)
        .single();
    if (insertError) throw mapDbError(insertError);
    const order = inserted as OrderRow;

    const providerResult = await provider.createOrder({
        orderId: order.id,
        userId: principal.profile.user_id,
        planCode,
        billingCycle,
        amountCents,
        currency: plan.currency,
    });

    if (providerResult.externalOrderId) {
        const { error: updateError } = await admin
            .from("payment_orders")
            .update({ external_order_id: providerResult.externalOrderId, updated_at: new Date().toISOString() })
            .eq("id", order.id);
        if (updateError) throw mapDbError(updateError);
        order.external_order_id = providerResult.externalOrderId;
    }

    await recordAudit(admin, {
        actorId: principal.profile.user_id,
        action: "payment_order_created",
        objectType: "payment_order",
        objectId: order.id,
        reason: null,
        details: { plan_code: planCode, billing_cycle: billingCycle, provider: provider.name, amount_cents: amountCents },
    });

    return {
        order: mapOrderRow(order, plan.name),
        instructions: providerResult.instructions,
        checkoutUrl: providerResult.checkoutUrl,
    };
}

/* ---------------------------------------------------------------- 管理侧 */

export async function adminSubscriptions(ctx: AuthedContext): Promise<AdminSubscriptions> {
    const admin = ctx.principal.admin();
    const [planList, userResult, subscriptionResult, orderResult] = await Promise.all([
        listPlans(admin),
        admin
            .from("profiles")
            .select("user_id, username, display_name, role, status")
            .order("created_at", { ascending: false })
            .limit(500),
        admin.from("subscriptions").select(SUBSCRIPTION_COLUMNS).order("created_at", { ascending: false }).limit(300),
        admin.from("payment_orders").select(ORDER_COLUMNS).order("created_at", { ascending: false }).limit(100),
    ]);
    if (userResult.error) throw mapDbError(userResult.error);
    if (subscriptionResult.error) throw mapDbError(subscriptionResult.error);
    if (orderResult.error) throw mapDbError(orderResult.error);

    const users = asRows<{
        user_id: string;
        username: string;
        display_name: string;
        role: string;
        status: string;
    }>(userResult.data);
    const profiles = new Map(users.map((user) => [user.user_id, user]));
    const planNames = new Map(planList.map((plan) => [plan.code, plan.name]));

    const subscriptions: AdminSubscriptionRow[] = asRows<SubscriptionRow>(subscriptionResult.data).map((row) => {
        const status = effectiveStatus(row);
        const profile = profiles.get(row.owner_id);
        return {
            id: row.id,
            ownerType: row.owner_type,
            ownerId: row.owner_id,
            ownerName: profile?.display_name ?? null,
            ownerUsername: profile?.username ?? null,
            planCode: row.plan_code,
            planName: planNames.get(row.plan_code) ?? row.plan_code,
            status,
            storedStatus: row.status,
            billingCycle: row.billing_cycle,
            source: row.source,
            currentPeriodEnd: row.current_period_end,
            cancelAtPeriodEnd: row.cancel_at_period_end,
            pausedRemainingDays: row.paused_remaining_days,
            readOnly: isReadOnlyStatus(status),
            createdAt: row.created_at ?? row.started_at,
        };
    });

    return {
        plans: planList,
        users: users.slice(0, 300).map((user) => ({
            userId: user.user_id,
            username: user.username,
            displayName: user.display_name,
            role: user.role as AdminSubscriptions["users"][number]["role"],
            status: user.status as AdminSubscriptions["users"][number]["status"],
        })),
        subscriptions,
        orders: asRows<OrderRow>(orderResult.data).map((row) =>
            mapOrderRow(row, planNames.get(row.plan_code), profiles.get(row.user_id)?.username)
        ),
    };
}

async function ensureOwnerSeat(admin: SupabaseClient, subscriptionId: string, userId: string): Promise<void> {
    const { data: member, error: memberError } = await admin
        .from("subscription_members")
        .select("subscription_id, removed_at")
        .eq("subscription_id", subscriptionId)
        .eq("user_id", userId)
        .maybeSingle();
    if (memberError) {
        const code = (memberError as { code?: string }).code;
        if (code === "42P01" || code === "PGRST205") return;
        throw mapDbError(memberError);
    }
    if (!member) {
        const { error } = await admin.from("subscription_members").insert({ subscription_id: subscriptionId, user_id: userId });
        if (error) throw mapDbError(error);
    } else if ((member as { removed_at: string | null }).removed_at) {
        const { error } = await admin
            .from("subscription_members")
            .update({ removed_at: null })
            .eq("subscription_id", subscriptionId)
            .eq("user_id", userId);
        if (error) throw mapDbError(error);
    }
}

async function upsertSubscription(
    admin: SupabaseClient,
    input: {
        ownerType: "account" | "organization";
        ownerId: string;
        planCode: string;
        billingCycle: BillingCycle;
        source: "manual" | "provider";
        periodEnd: string | null;
        startedAt?: string;
    }
): Promise<{ subscriptionId: string; created: boolean; previousEnd: string | null }> {
    const { data: existingData, error: existingError } = await admin
        .from("subscriptions")
        .select(SUBSCRIPTION_COLUMNS)
        .eq("owner_type", input.ownerType)
        .eq("owner_id", input.ownerId)
        .in("status", LIVE_SUBSCRIPTION_STATUSES)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (existingError) throw mapDbError(existingError);
    const existing = existingData as SubscriptionRow | null;
    const now = new Date().toISOString();

    if (existing) {
        const { error } = await admin
            .from("subscriptions")
            .update({
                plan_code: input.planCode,
                status: "active",
                billing_cycle: input.billingCycle,
                source: input.source,
                current_period_end: input.periodEnd,
                paused_remaining_days: null,
                pause_reason: null,
                cancel_at_period_end: false,
                updated_at: now,
            })
            .eq("id", existing.id);
        if (error) throw mapDbError(error);
        if (input.ownerType === "account") await ensureOwnerSeat(admin, existing.id, input.ownerId);
        return { subscriptionId: existing.id, created: false, previousEnd: existing.current_period_end };
    }

    const { data: inserted, error: insertError } = await admin
        .from("subscriptions")
        .insert({
            owner_type: input.ownerType,
            owner_id: input.ownerId,
            plan_code: input.planCode,
            status: "active",
            billing_cycle: input.billingCycle,
            source: input.source,
            started_at: input.startedAt ?? now,
            current_period_end: input.periodEnd,
            paused_remaining_days: null,
            cancel_at_period_end: false,
            updated_at: now,
        })
        .select("id")
        .single();
    if (insertError) throw mapDbError(insertError);
    const subscriptionId = (inserted as { id: string }).id;
    if (input.ownerType === "account") await ensureOwnerSeat(admin, subscriptionId, input.ownerId);
    return { subscriptionId, created: true, previousEnd: null };
}

export async function grantSubscription(ctx: AuthedContext) {
    const body = await ctx.body<{
        userId?: unknown;
        organizationId?: unknown;
        planCode?: unknown;
        billingCycle?: unknown;
        currentPeriodEnd?: unknown;
        reason?: unknown;
    }>();
    const hasUser = body.userId !== undefined && body.userId !== null && body.userId !== "";
    const hasOrg = body.organizationId !== undefined && body.organizationId !== null && body.organizationId !== "";
    if (hasUser === hasOrg) throw errors.invalid("userId or organizationId is required");
    const ownerType: "account" | "organization" = hasUser ? "account" : "organization";
    const ownerId = hasUser ? uuid(body.userId, "userId") : uuid(body.organizationId, "organizationId");
    const planCode = text(body.planCode, "planCode", { max: 40 });
    const billingCycle = body.billingCycle;
    if (billingCycle !== "monthly" && billingCycle !== "yearly" && billingCycle !== "manual") {
        throw errors.invalid("billingCycle must be monthly, yearly or manual");
    }
    const reason = text(body.reason, "reason", { max: 2000 });
    const providedEnd = isoOrNull(body.currentPeriodEnd, "currentPeriodEnd");
    const admin = ctx.principal.admin();

    const [planLookup, ownerLookup] = await Promise.all([
        admin.from("plans").select("code, tier").eq("code", planCode).maybeSingle(),
        ownerType === "account"
            ? admin.from("profiles").select("user_id").eq("user_id", ownerId).maybeSingle()
            : admin.from("organizations").select("id").eq("id", ownerId).maybeSingle(),
    ]);
    if (planLookup.error) throw mapDbError(planLookup.error);
    if (ownerLookup.error) throw mapDbError(ownerLookup.error);
    if (!planLookup.data) throw errors.notFound("Plan not found");
    if (!ownerLookup.data) throw errors.notFound(ownerType === "account" ? "Account not found" : "Organization not found");
    if (ownerType === "organization" && !String(planCode).startsWith("org_")) {
        throw errors.invalid("Organization subscriptions require an org_ plan");
    }
    if (ownerType === "account" && String(planCode).startsWith("org_")) {
        throw errors.invalid("Organization plans can only be granted to organizations");
    }

    const { data: existingData, error: existingError } = await admin
        .from("subscriptions")
        .select(SUBSCRIPTION_COLUMNS)
        .eq("owner_type", ownerType)
        .eq("owner_id", ownerId)
        .in("status", LIVE_SUBSCRIPTION_STATUSES)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (existingError) throw mapDbError(existingError);
    const existing = existingData as SubscriptionRow | null;

    const periodEnd =
        providedEnd ??
        (billingCycle === "manual" ? null : computePeriodEnd(billingCycle, new Date(), existing?.current_period_end ?? null));

    const result = await upsertSubscription(admin, {
        ownerType,
        ownerId,
        planCode,
        billingCycle,
        source: "manual",
        periodEnd,
    });

    if (ownerType === "organization") {
        const { error: syncError } = await admin.rpc("server_sync_organization_pause", { p_org_id: ownerId });
        if (syncError) throw mapDbError(syncError);
    }

    await recordAudit(admin, {
        actorId: ctx.principal.profile.user_id,
        action: result.created ? "subscription_granted" : "subscription_renewed",
        objectType: "subscription",
        objectId: result.subscriptionId,
        reason,
        details: {
            owner_type: ownerType,
            owner_id: ownerId,
            user_id: ownerType === "account" ? ownerId : null,
            organization_id: ownerType === "organization" ? ownerId : null,
            plan_code: planCode,
            billing_cycle: billingCycle,
            current_period_end: periodEnd,
        },
    });

    return { status: "ok" as const, subscriptionId: result.subscriptionId };
}

export async function updateSubscription(ctx: AuthedContext) {
    const subscriptionId = uuid(ctx.params.subscriptionId, "subscriptionId");
    const body = await ctx.body<{ action?: unknown; reason?: unknown }>();
    const action = body.action;
    if (action !== "cancel" && action !== "resume" && action !== "pause" && action !== "expire") {
        throw errors.invalid("action must be cancel, resume, pause or expire");
    }
    const reason = text(body.reason, "reason", { max: 2000 });
    const admin = ctx.principal.admin();

    const { data: currentData, error: lookupError } = await admin
        .from("subscriptions")
        .select(SUBSCRIPTION_COLUMNS)
        .eq("id", subscriptionId)
        .maybeSingle();
    if (lookupError) throw mapDbError(lookupError);
    if (!currentData) throw errors.notFound("Subscription not found");
    const current = currentData as SubscriptionRow;
    const now = new Date();
    const nowIso = now.toISOString();

    let update: Record<string, unknown>;
    let actionName: string;
    if (action === "cancel") {
        const end = current.current_period_end ? Date.parse(current.current_period_end) : NaN;
        if (Number.isFinite(end) && end > now.getTime()) {
            update = { cancel_at_period_end: true, updated_at: nowIso };
        } else {
            update = {
                status: "cancelled",
                cancel_at_period_end: false,
                pause_reason: null,
                paused_remaining_days: null,
                updated_at: nowIso,
            };
        }
        actionName = "subscription_cancelled";
    } else if (action === "expire") {
        update = {
            status: "expired",
            cancel_at_period_end: false,
            pause_reason: null,
            paused_remaining_days: null,
            updated_at: nowIso,
        };
        actionName = "subscription_expired";
    } else if (action === "pause") {
        update = {
            status: "paused",
            pause_reason: "manual",
            paused_remaining_days: daysUntil(current.current_period_end, now),
            updated_at: nowIso,
        };
        actionName = "subscription_paused";
    } else {
        if (current.status !== "paused") throw errors.invalid("Only paused subscriptions can be resumed");
        const newEnd =
            current.paused_remaining_days !== null
                ? new Date(now.getTime() + current.paused_remaining_days * 86_400_000).toISOString()
                : current.current_period_end;
        update = {
            status: "active",
            current_period_end: newEnd,
            paused_remaining_days: null,
            pause_reason: null,
            updated_at: nowIso,
        };
        actionName = "subscription_resumed";
    }

    const { error: updateError } = await admin.from("subscriptions").update(update).eq("id", subscriptionId);
    if (updateError) throw mapDbError(updateError);
    if (current.owner_type === "organization") {
        const { error: syncError } = await admin.rpc("server_sync_organization_pause", {
            p_org_id: current.owner_id,
        });
        if (syncError) throw mapDbError(syncError);
    }

    await recordAudit(admin, {
        actorId: ctx.principal.profile.user_id,
        action: actionName,
        objectType: "subscription",
        objectId: subscriptionId,
        reason,
        details: { owner_type: current.owner_type, owner_id: current.owner_id },
    });

    return { status: "ok" as const };
}

async function fulfillPaidOrder(
    admin: SupabaseClient,
    order: OrderRow,
    actorId: string | null,
    reason: string | null,
    paidAt?: string | null
): Promise<void> {
    if (order.status === "paid") return;
    if (order.status === "cancelled") throw errors.conflict("Order has been cancelled");

    const nowIso = new Date().toISOString();
    const { error: orderError } = await admin
        .from("payment_orders")
        .update({ status: "paid", paid_at: paidAt ?? nowIso, updated_at: nowIso })
        .eq("id", order.id)
        .eq("status", "pending");
    if (orderError) throw mapDbError(orderError);

    const { data: existingData, error: existingError } = await admin
        .from("subscriptions")
        .select(SUBSCRIPTION_COLUMNS)
        .eq("owner_type", "account")
        .eq("owner_id", order.user_id)
        .in("status", LIVE_SUBSCRIPTION_STATUSES)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (existingError) throw mapDbError(existingError);
    const existing = existingData as SubscriptionRow | null;
    const periodEnd = computePeriodEnd(order.billing_cycle, new Date(), existing?.current_period_end ?? null);

    const result = await upsertSubscription(admin, {
        ownerType: "account",
        ownerId: order.user_id,
        planCode: order.plan_code,
        billingCycle: order.billing_cycle,
        source: order.provider === "manual" ? "manual" : "provider",
        periodEnd,
    });

    await recordAudit(admin, {
        actorId,
        action: "payment_order_paid",
        objectType: "payment_order",
        objectId: order.id,
        reason,
        details: {
            user_id: order.user_id,
            subscription_id: result.subscriptionId,
            plan_code: order.plan_code,
            billing_cycle: order.billing_cycle,
            provider: order.provider,
        },
    });
}

export async function confirmOrder(ctx: AuthedContext) {
    const orderId = uuid(ctx.params.orderId, "orderId");
    const body = await ctx.body<{ reason?: unknown }>();
    const reason = text(body.reason, "reason", { max: 2000 });
    const admin = ctx.principal.admin();

    const { data: orderData, error: lookupError } = await admin
        .from("payment_orders")
        .select(ORDER_COLUMNS)
        .eq("id", orderId)
        .maybeSingle();
    if (lookupError) throw mapDbError(lookupError);
    if (!orderData) throw errors.notFound("Order not found");

    await fulfillPaidOrder(admin, orderData as OrderRow, ctx.principal.profile.user_id, reason);
    return { status: "ok" as const };
}

export async function cancelOrder(ctx: AuthedContext) {
    const orderId = uuid(ctx.params.orderId, "orderId");
    const body = await ctx.body<{ reason?: unknown }>();
    const reason = text(body.reason, "reason", { max: 2000 });
    const admin = ctx.principal.admin();

    const { data: orderData, error: lookupError } = await admin
        .from("payment_orders")
        .select(ORDER_COLUMNS)
        .eq("id", orderId)
        .maybeSingle();
    if (lookupError) throw mapDbError(lookupError);
    if (!orderData) throw errors.notFound("Order not found");
    const order = orderData as OrderRow;
    if (order.status === "paid") throw errors.conflict("Paid orders cannot be cancelled");

    const nowIso = new Date().toISOString();
    const { error: updateError } = await admin
        .from("payment_orders")
        .update({ status: "cancelled", updated_at: nowIso })
        .eq("id", orderId)
        .eq("status", "pending");
    if (updateError) throw mapDbError(updateError);

    await recordAudit(admin, {
        actorId: ctx.principal.profile.user_id,
        action: "payment_order_cancelled",
        objectType: "payment_order",
        objectId: orderId,
        reason,
        details: { user_id: order.user_id },
    });
    return { status: "ok" as const };
}

/* ---------------------------------------------------------------- 回调 */

export async function paymentWebhook(ctx: PublicContext) {
    const providerName = ctx.params.provider ?? "";
    const provider = getPaymentProvider(providerName);
    const rawBody = await ctx.request.text();
    if (!rawBody || rawBody.length > 1_000_000) throw errors.invalid("Invalid webhook body");
    const headers = ctx.request.headers;
    const verified = await provider.verifyWebhook(rawBody, headers);
    if (!verified) throw errors.forbidden("Invalid webhook signature");
    const event = await provider.parseWebhook(rawBody, headers);
    if (!event.externalOrderId) throw errors.invalid("Webhook is missing an external order id");

    const admin = serviceClient();
    const { data: orderData, error: lookupError } = await admin
        .from("payment_orders")
        .select(ORDER_COLUMNS)
        .eq("provider", providerName)
        .eq("external_order_id", event.externalOrderId)
        .maybeSingle();
    if (lookupError) throw mapDbError(lookupError);
    if (!orderData) throw errors.notFound("Order not found");
    const order = orderData as OrderRow;

    if (event.status === "cancelled") {
        if (order.status === "pending") {
            const nowIso = new Date().toISOString();
            const { error } = await admin
                .from("payment_orders")
                .update({ status: "cancelled", updated_at: nowIso })
                .eq("id", order.id)
                .eq("status", "pending");
            if (error) throw mapDbError(error);
            await recordAudit(admin, {
                actorId: null,
                action: "payment_order_cancelled",
                objectType: "payment_order",
                objectId: order.id,
                reason: `provider webhook (${providerName})`,
                details: {},
            });
        }
        return { status: "ok" as const };
    }

    await fulfillPaidOrder(admin, order, null, `provider webhook (${providerName})`, event.paidAt);
    return { status: "ok" as const };
}
