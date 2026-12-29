import type { SupabaseClient } from "@supabase/supabase-js";
import type { BillingCycle, Entitlement, Plan, SubscriptionSource, SubscriptionStatus } from "@zentrix/package-api_client/types";
import { errors } from "./http";

export interface SubscriptionRow {
    id: string;
    owner_type: "account" | "organization";
    owner_id: string;
    plan_code: string;
    status: SubscriptionStatus;
    billing_cycle: BillingCycle;
    source: SubscriptionSource;
    started_at: string;
    current_period_end: string | null;
    paused_remaining_days: number | null;
    pause_reason?: string | null;
    cancel_at_period_end: boolean;
    created_at?: string;
}

export interface PlanRow {
    code: string;
    name: string;
    tier: "standard" | "pro";
    price_monthly_cents: number | null;
    price_yearly_cents: number | null;
    currency: string;
    seat_limit: number | null;
    features: unknown;
    is_public: boolean;
}

export const LIVE_SUBSCRIPTION_STATUSES: SubscriptionStatus[] = ["trial", "active"];

const FALLBACK_PLAN: Plan = {
    code: "standard",
    name: "标准授权",
    tier: "standard",
    priceMonthlyCents: 4900,
    priceYearlyCents: 49000,
    currency: "CNY",
    seatLimit: 8,
    features: [],
    isPublic: true,
};

export function mapPlanRow(row: PlanRow): Plan {
    return {
        code: row.code,
        name: row.name,
        tier: row.tier,
        priceMonthlyCents: row.price_monthly_cents,
        priceYearlyCents: row.price_yearly_cents,
        currency: row.currency,
        seatLimit: row.seat_limit,
        features: Array.isArray(row.features) ? (row.features as string[]) : [],
        isPublic: Boolean(row.is_public),
    };
}

/**
 * 惰性判定到期：trial/active 且 current_period_end 已过 → 视为 expired。
 * 不依赖定时任务，读取时计算。
 */
export function effectiveStatus(
    row: Pick<SubscriptionRow, "status" | "current_period_end">,
    now: Date = new Date()
): SubscriptionStatus {
    if (row.status === "trial" || row.status === "active") {
        if (row.current_period_end) {
            const end = Date.parse(row.current_period_end);
            if (Number.isFinite(end) && end <= now.getTime()) return "expired";
        }
    }
    return row.status;
}

export function isReadOnlyStatus(status: SubscriptionStatus): boolean {
    return status === "expired" || status === "cancelled" || status === "paused";
}

/**
 * 无订阅记录时只读。
 */
export function resolveEntitlement(
    subscription: SubscriptionRow | null,
    plan: Plan | null,
    now: Date = new Date()
): Entitlement {
    if (!subscription) {
        return {
            planCode: null,
            planName: null,
            status: "unsubscribed",
            billingCycle: "manual",
            source: "legacy",
            currentPeriodEnd: null,
            cancelAtPeriodEnd: false,
            seatLimit: null,
            seatsUsed: 0,
            daysRemaining: null,
            features: [],
            readOnly: true,
            subscriptionId: null,
            pauseReason: null,
        };
    }

    const status = effectiveStatus(subscription, now);
    const selectedPlan = plan ?? FALLBACK_PLAN;
    return {
        planCode: subscription.plan_code,
        planName: selectedPlan.name,
        status,
        billingCycle: subscription.billing_cycle,
        source: subscription.source,
        currentPeriodEnd: subscription.current_period_end,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        seatLimit: selectedPlan.seatLimit,
        seatsUsed: 0,
        daysRemaining: status === "paused" ? subscription.paused_remaining_days : daysUntil(subscription.current_period_end, now),
        features: selectedPlan.features,
        readOnly: isReadOnlyStatus(status),
        subscriptionId: subscription.id,
        pauseReason:
            (subscription.pause_reason as "manual" | "org" | null | undefined) ?? (status === "paused" ? "manual" : null),
    };
}

// null 表示合同不限席；统计不可用时客户端应隐藏数字，不能据此判断权限。
type EntitlementWithSeatStats = Entitlement & { seatStatsUnavailable?: boolean };

type SeatOwner = Pick<SubscriptionRow, "owner_type" | "owner_id" | "id">;

async function loadSeatsUsed(admin: SupabaseClient, subscription: SeatOwner): Promise<number> {
    const org = subscription.owner_type === "organization";
    const { count, error } = await admin
        .from(org ? "organization_members" : "subscription_members")
        .select("user_id", { count: "exact", head: true })
        .eq(org ? "organization_id" : "subscription_id", org ? subscription.owner_id : subscription.id)
        .is("removed_at", null);
    if (error) throw error;
    if (count == null) throw new Error("Missing exact seat count");
    return count;
}

async function loadContractLimit(admin: SupabaseClient, organizationId: string): Promise<number | null> {
    const { data, error } = await admin.from("organizations").select("seat_limit").eq("id", organizationId).maybeSingle();
    if (error) throw error;
    if (data?.seat_limit === undefined) throw new Error("Missing organization seat limit");
    return data.seat_limit;
}

async function withSeatStats(
    admin: SupabaseClient,
    subscription: SeatOwner,
    entitlement: Entitlement
): Promise<EntitlementWithSeatStats> {
    const [usage, limit] = await Promise.allSettled([
        loadSeatsUsed(admin, subscription),
        subscription.owner_type === "organization" ? loadContractLimit(admin, subscription.owner_id) : entitlement.seatLimit,
    ]);
    const result: EntitlementWithSeatStats = { ...entitlement };
    if (usage.status === "fulfilled") result.seatsUsed = usage.value;
    else console.error("[api] seat count unavailable", usage.reason);
    if (limit.status === "fulfilled") result.seatLimit = limit.value;
    else console.error("[api] organization seat limit unavailable", limit.reason);
    if (usage.status === "rejected" || limit.status === "rejected") result.seatStatsUnavailable = true;
    return result;
}

/**
 * 读取账号生效授权：组织订阅 > 席位订阅 > 自有账号订阅。
 * 订阅状态不再限定为 live：expired/cancelled 会作为只读授权返回；完全没有任何订阅时也 fail-closed 只读。
 * 在同一事务内恢复自然到期后的个人授权并选择有效订阅；查询失败时只读。
 */
export async function loadEntitlement(admin: SupabaseClient, userId: string): Promise<EntitlementWithSeatStats> {
    try {
        const { data, error } = await admin.rpc("server_effective_subscription", { p_user: userId }).maybeSingle();
        if (error) throw error;
        const subscription = data as SubscriptionRow | null;

        if (!subscription) return resolveEntitlement(null, null);

        const { data: planRow, error: planError } = await admin
            .from("plans")
            .select("code, name, tier, price_monthly_cents, price_yearly_cents, currency, seat_limit, features, is_public")
            .eq("code", subscription.plan_code)
            .maybeSingle();
        if (planError) throw planError;
        const entitlement = resolveEntitlement(subscription, planRow ? mapPlanRow(planRow as PlanRow) : null);
        return withSeatStats(admin, subscription, entitlement);
    } catch (error) {
        console.error("[api] entitlement lookup failed", error);
        return unavailableEntitlement();
    }
}

export function unavailableEntitlement(): Entitlement {
    return { ...resolveEntitlement(null, null), status: "unavailable" };
}

export const WORKSPACE_SUBSCRIPTION_COLUMNS =
    "id, owner_id, owner_type, plan_code, status, billing_cycle, source, started_at, current_period_end, paused_remaining_days, pause_reason, cancel_at_period_end, created_at, plan:plans(code,name,tier,price_monthly_cents,price_yearly_cents,currency,seat_limit,features,is_public)";

export type WorkspaceSubscription = SubscriptionRow & { plan: PlanRow | null };

// Rows arrive newest first (created_at, id). Prefer live grants, then the
// account's frozen grant, then history, without comparing unrelated owners.
export function workspaceEntitlement(rows: WorkspaceSubscription[], now: Date): Entitlement {
    const selected =
        rows.find((row) => LIVE_SUBSCRIPTION_STATUSES.includes(effectiveStatus(row, now))) ??
        rows.find((row) => row.owner_type === "account" && row.status === "paused") ??
        rows[0];
    if (!selected) return resolveEntitlement(null, null);
    if (!selected.plan) return unavailableEntitlement();
    return resolveEntitlement(selected, mapPlanRow(selected.plan), now);
}

export function personalSeatStats(admin: SupabaseClient, userId: string, entitlement: Entitlement) {
    if (!entitlement.subscriptionId) return entitlement;
    return withSeatStats(admin, { owner_type: "account", owner_id: userId, id: entitlement.subscriptionId }, entitlement);
}

/** 按套餐权益做功能门（如 course_review / audit_log）。 */
export async function assertFeature(admin: SupabaseClient, userId: string, feature: string): Promise<Entitlement> {
    const entitlement = await loadEntitlement(admin, userId);
    if (!entitlement.features.includes(feature)) {
        throw errors.forbidden("当前订阅不包含此功能，请升级授权");
    }
    return entitlement;
}

/** 到期/取消/暂停后只读：拒绝新增、邀请、提交与运行。 */
export async function assertWritable(admin: SupabaseClient, userId: string): Promise<Entitlement> {
    const entitlement = await loadEntitlement(admin, userId);
    if (entitlement.readOnly) {
        throw errors.forbidden("当前账号为只读模式，请检查授权状态");
    }
    return entitlement;
}

export function hasFeature(entitlement: Entitlement, feature: string): boolean {
    return entitlement.features.includes(feature);
}

export function addBillingPeriod(from: Date, cycle: BillingCycle): Date | null {
    if (cycle === "manual") return null;
    const next = new Date(from.getTime());
    // 先定位目标月最后一天，再取原日期和月底的较小值，避免 JS 自动溢出到下个月。
    const months = cycle === "monthly" ? 1 : 12;
    next.setUTCMonth(from.getUTCMonth() + months + 1, 0);
    next.setUTCDate(Math.min(from.getUTCDate(), next.getUTCDate()));
    return next;
}

/**
 * 续期：从「现在」和「既有到期日」中较晚者起算一个周期；
 * 暂停续费传入冻结的剩余毫秒数，替代过时的原到期日；人工开通且未给到期日时返回 null（不限期）。
 */
export function computePeriodEnd(
    cycle: BillingCycle,
    now: Date = new Date(),
    existingEnd: string | null = null,
    pausedRemainingMs?: number | null
): string | null {
    if (cycle === "manual") return null;
    const existing = pausedRemainingMs === undefined ? Date.parse(existingEnd ?? "") : now.getTime() + (pausedRemainingMs ?? 0);
    const base = Number.isFinite(existing) && existing > now.getTime() ? new Date(existing) : now;
    return addBillingPeriod(base, cycle)?.toISOString() ?? null;
}

export function daysUntil(end: string | null, now: Date = new Date()): number | null {
    if (!end) return null;
    const ms = Date.parse(end) - now.getTime();
    if (!Number.isFinite(ms)) return null;
    return Math.max(0, Math.ceil(ms / 86_400_000));
}
