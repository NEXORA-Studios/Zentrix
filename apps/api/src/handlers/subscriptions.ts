import type {
    AdminSubscriptionRow,
    AdminSubscriptions,
    BillingCycle,
    CreateSubscriptionOrderResult,
    EntitlementResult,
    MyOrdersResult,
    PaymentOrder,
} from "@zentrix/package-api_client/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { authenticate } from "../auth";
import {
    effectiveStatus,
    isReadOnlyStatus,
    loadEntitlement,
    mapPlanRow,
    type PlanRow,
    type SubscriptionRow,
} from "../entitlements";
import { asRows, errors, isoOrNull, mapDbError, text, uuid } from "../http";
import { collectPages, pageRequest, paginationMeta } from "../pagination";
import { listPlans, PLAN_COLUMNS } from "../plans";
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

/* ---------------------------------------------------------------- 用户侧 */

export async function plans() {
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

    return {
        order: mapOrderRow(order, plan.name),
        instructions: providerResult.instructions,
        checkoutUrl: providerResult.checkoutUrl,
    };
}

/* ---------------------------------------------------------------- 管理侧 */

export async function adminSubscriptions(ctx: AuthedContext): Promise<AdminSubscriptions> {
    const admin = ctx.principal.admin();
    const page = pageRequest(ctx.url);
    const orderPage = pageRequest(ctx.url, {
        pageParam: "orderPage",
        pageSizeParam: "orderPageSize",
        defaultPageSize: 25,
    });
    const [planList, userResult, subscriptionResult, orderResult] = await Promise.all([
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
        admin
            .from("subscriptions")
            .select(SUBSCRIPTION_COLUMNS, { count: "exact" })
            .order("created_at", { ascending: false })
            .order("id")
            .range(page.offset, page.offset + page.pageSize - 1),
        admin
            .from("payment_orders")
            .select(ORDER_COLUMNS, { count: "exact" })
            .order("created_at", { ascending: false })
            .order("id")
            .range(orderPage.offset, orderPage.offset + orderPage.pageSize - 1),
    ]);
    if (subscriptionResult.error) throw mapDbError(subscriptionResult.error);
    if (orderResult.error) throw mapDbError(orderResult.error);

    const users = userResult;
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
        users: users.map((user) => ({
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
        pagination: paginationMeta(page, subscriptionResult.count),
        orderPagination: paginationMeta(orderPage, orderResult.count),
    };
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
    const { data, error } = await ctx.principal.admin().rpc("server_grant_subscription", {
        p_actor: ctx.principal.profile.user_id,
        p_owner_type: ownerType,
        p_owner: ownerId,
        p_plan: planCode,
        p_cycle: billingCycle,
        p_end: providedEnd ?? null,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const, subscriptionId: data as string };
}

export async function updateSubscription(ctx: AuthedContext) {
    const subscriptionId = uuid(ctx.params.subscriptionId, "subscriptionId");
    const body = await ctx.body<{ action?: unknown; reason?: unknown }>();
    const action = body.action;
    if (action !== "cancel" && action !== "resume" && action !== "pause" && action !== "expire") {
        throw errors.invalid("action must be cancel, resume, pause or expire");
    }
    const reason = text(body.reason, "reason", { max: 2000 });
    const { error } = await ctx.principal.admin().rpc("server_update_subscription", {
        p_actor: ctx.principal.profile.user_id,
        p_id: subscriptionId,
        p_action: action,
        p_reason: reason,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

async function transitionOrder(
    admin: SupabaseClient,
    orderId: string,
    status: "paid" | "cancelled",
    actorId: string | null,
    reason: string,
    paidAt: string | null = null
) {
    const { error } = await admin.rpc("server_transition_payment_order", {
        p_actor: actorId,
        p_id: orderId,
        p_status: status,
        p_reason: reason,
        p_paid_at: paidAt,
    });
    if (error) throw mapDbError(error);
    return { status: "ok" as const };
}

async function adminTransitionOrder(ctx: AuthedContext, status: "paid" | "cancelled") {
    const orderId = uuid(ctx.params.orderId, "orderId");
    const body = await ctx.body<{ reason?: unknown }>();
    const reason = text(body.reason, "reason", { max: 2000 });
    return transitionOrder(ctx.principal.admin(), orderId, status, ctx.principal.profile.user_id, reason);
}

export function confirmOrder(ctx: AuthedContext) {
    return adminTransitionOrder(ctx, "paid");
}

export function cancelOrder(ctx: AuthedContext) {
    return adminTransitionOrder(ctx, "cancelled");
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
        .select("id")
        .eq("provider", providerName)
        .eq("external_order_id", event.externalOrderId)
        .maybeSingle();
    if (lookupError) throw mapDbError(lookupError);
    if (!orderData) throw errors.notFound("Order not found");
    return transitionOrder(admin, orderData.id, event.status, null, `provider webhook (${providerName})`, event.paidAt);
}
