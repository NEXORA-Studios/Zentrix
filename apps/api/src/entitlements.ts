import type { SupabaseClient } from "@supabase/supabase-js";
import type { BillingCycle, Entitlement, Plan, SubscriptionSource, SubscriptionStatus } from "@zentrix/package-api_client/types";
import { asRows, errors } from "./http";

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

export const LIVE_SUBSCRIPTION_STATUSES: SubscriptionStatus[] = ["trial", "active", "paused"];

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
 * 无订阅记录的历史账号按 legacy 标准授权处理（可写、无到期日），
 * 与迁移回填的 legacy 订阅行为一致。
 */
export function resolveEntitlement(
    subscription: SubscriptionRow | null,
    plan: Plan | null,
    now: Date = new Date()
): Entitlement {
    if (!subscription) {
        const fallbackPlan = plan ?? FALLBACK_PLAN;
        return {
            planCode: fallbackPlan.code,
            planName: fallbackPlan.name,
            status: "expired",
            billingCycle: "manual",
            source: "legacy",
            currentPeriodEnd: null,
            cancelAtPeriodEnd: false,
            seatLimit: fallbackPlan.seatLimit,
            seatsUsed: 0,
            daysRemaining: null,
            features: fallbackPlan.features,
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
        daysRemaining: daysUntil(subscription.current_period_end, now),
        features: selectedPlan.features,
        readOnly: isReadOnlyStatus(status),
        subscriptionId: subscription.id,
        pauseReason:
            (subscription.pause_reason as "manual" | "org" | null | undefined) ?? (status === "paused" ? "manual" : null),
    };
}

function legacyEntitlement(): Entitlement {
    return resolveEntitlement(null, null);
}

/**
 * 读取账号生效授权：组织订阅优先于个人订阅（组织订阅存在时个人订阅即使暂停也会被跳过）。
 * 表尚未迁移时退回 legacy 授权，避免阻断已有部署。
 */
const SUBSCRIPTION_SELECT =
    "id, owner_type, owner_id, plan_code, status, billing_cycle, source, started_at, current_period_end, paused_remaining_days, pause_reason, cancel_at_period_end, created_at";

function pickSubscription(rows: SubscriptionRow[]): SubscriptionRow | null {
    if (!rows.length) return null;
    const live = rows.find((row) => LIVE_SUBSCRIPTION_STATUSES.includes(row.status));
    if (live) return live;
    const sorted = [...rows].sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
    return sorted[0] ?? rows[0] ?? null;
}

async function loadSeatsUsed(admin: SupabaseClient, subscription: SubscriptionRow): Promise<number> {
    try {
        if (subscription.owner_type === "organization") {
            const { count, error } = await admin
                .from("organization_members")
                .select("user_id", { count: "exact", head: true })
                .eq("organization_id", subscription.owner_id)
                .is("removed_at", null);
            if (!error) return count ?? 0;
        } else {
            const { count, error } = await admin
                .from("subscription_members")
                .select("user_id", { count: "exact", head: true })
                .eq("subscription_id", subscription.id)
                .is("removed_at", null);
            if (!error) return count ?? 0;
        }
    } catch {
        // ignore and fall back to 0
    }
    return 0;
}

/**
 * 读取账号生效授权：组织订阅 > 席位订阅 > 自有账号订阅。
 * 订阅状态不再限定为 live：expired/cancelled 会作为只读授权返回；完全没有任何订阅时也 fail-closed 只读。
 * 表尚未迁移时退回旧的 legacy 可写行为，避免阻断已有部署。
 */
export async function loadEntitlement(admin: SupabaseClient, userId: string): Promise<Entitlement> {
    try {
        const { data: memberships, error: membershipError } = await admin
            .from("organization_members")
            .select("organization_id")
            .eq("user_id", userId)
            .is("removed_at", null)
            .limit(20);
        if (membershipError) throw membershipError;

        const orgIds = (memberships ?? []).map((row) => (row as { organization_id: string }).organization_id);
        let subscription: SubscriptionRow | null = null;

        if (orgIds.length) {
            const { data, error } = await admin
                .from("subscriptions")
                .select(SUBSCRIPTION_SELECT)
                .eq("owner_type", "organization")
                .in("owner_id", orgIds)
                .order("created_at", { ascending: false })
                .limit(20);
            if (error) throw error;
            subscription = pickSubscription(asRows<SubscriptionRow>(data));
        }

        if (!subscription) {
            const { data: memberRows, error: memberError } = await admin
                .from("subscription_members")
                .select("subscription_id")
                .eq("user_id", userId)
                .is("removed_at", null)
                .limit(20);
            if (memberError) throw memberError;
            const subIds = (memberRows ?? []).map((row) => (row as { subscription_id: string }).subscription_id);
            if (subIds.length) {
                const { data, error } = await admin
                    .from("subscriptions")
                    .select(SUBSCRIPTION_SELECT)
                    .in("id", subIds)
                    .order("created_at", { ascending: false })
                    .limit(20);
                if (error) throw error;
                subscription = pickSubscription(asRows<SubscriptionRow>(data));
            }
        }

        if (!subscription) {
            const { data, error } = await admin
                .from("subscriptions")
                .select(SUBSCRIPTION_SELECT)
                .eq("owner_type", "account")
                .eq("owner_id", userId)
                .order("created_at", { ascending: false })
                .limit(20);
            if (error) throw error;
            subscription = pickSubscription(asRows<SubscriptionRow>(data));
        }

        if (!subscription) {
            const { data: fallbackPlan } = await admin
                .from("plans")
                .select("code, name, tier, price_monthly_cents, price_yearly_cents, currency, seat_limit, features, is_public")
                .eq("code", "standard")
                .maybeSingle();
            return resolveEntitlement(null, fallbackPlan ? mapPlanRow(fallbackPlan as PlanRow) : null);
        }

        const { data: planRow, error: planError } = await admin
            .from("plans")
            .select("code, name, tier, price_monthly_cents, price_yearly_cents, currency, seat_limit, features, is_public")
            .eq("code", subscription.plan_code)
            .maybeSingle();
        if (planError) throw planError;
        const seatsUsed = await loadSeatsUsed(admin, subscription);
        const entitlement = resolveEntitlement(subscription, planRow ? mapPlanRow(planRow as PlanRow) : null);
        return { ...entitlement, seatsUsed };
    } catch (error) {
        const code = (error as { code?: string } | null)?.code;
        if (code === "42P01" || code === "PGRST205" || code === "PGRST204") {
            return {
                ...resolveEntitlement(null, null),
                readOnly: false,
                status: "active",
                source: "legacy",
            };
        }
        console.error("[api] entitlement lookup failed", error);
        return { ...resolveEntitlement(null, null), readOnly: false, status: "active", source: "legacy" };
    }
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
        throw errors.forbidden("订阅已到期或已暂停，当前账号为只读模式");
    }
    return entitlement;
}

export function hasFeature(entitlement: Entitlement, feature: string): boolean {
    return entitlement.features.includes(feature);
}

export function addBillingPeriod(from: Date, cycle: BillingCycle): Date | null {
    if (cycle === "manual") return null;
    const next = new Date(from.getTime());
    if (cycle === "monthly") next.setUTCMonth(next.getUTCMonth() + 1);
    else next.setUTCFullYear(next.getUTCFullYear() + 1);
    return next;
}

/**
 * 续期：从「现在」和「既有到期日」中较晚者起算一个周期；
 * 人工开通且未给到期日时返回 null（不限期）。
 */
export function computePeriodEnd(
    cycle: BillingCycle,
    now: Date = new Date(),
    existingEnd: string | null = null
): string | null {
    if (cycle === "manual") return null;
    const existing = existingEnd ? Date.parse(existingEnd) : NaN;
    const base = Number.isFinite(existing) && existing > now.getTime() ? new Date(existing) : now;
    return addBillingPeriod(base, cycle)?.toISOString() ?? null;
}

export function daysUntil(end: string | null, now: Date = new Date()): number | null {
    if (!end) return null;
    const ms = Date.parse(end) - now.getTime();
    if (!Number.isFinite(ms)) return null;
    return Math.max(0, Math.ceil(ms / 86_400_000));
}
