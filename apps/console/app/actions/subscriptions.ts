"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError } from "@zentrix/package-api_client";
import type { MutationState } from "@/app/actions/types";
import { requireAdmin } from "@/lib/admin-session";

function parsePeriodEnd(value: string): string | null | "invalid" {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return "invalid";
    const date = new Date(`${trimmed}:00+08:00`);
    if (Number.isNaN(date.getTime())) return "invalid";
    return date.toISOString();
}

export async function grantSubscriptionAction(_state: MutationState, formData: FormData): Promise<MutationState> {
    const userId = String(formData.get("userId") ?? "");
    const planCode = String(formData.get("planCode") ?? "");
    const billingCycle = String(formData.get("billingCycle") ?? "manual");
    const reason = String(formData.get("reason") ?? "").trim();
    const periodEnd = parsePeriodEnd(String(formData.get("currentPeriodEnd") ?? ""));
    if (!userId || !planCode || !reason || !["monthly", "yearly", "manual"].includes(billingCycle) || periodEnd === "invalid") {
        return { status: "error" };
    }

    const { api } = await requireAdmin();
    try {
        await api.admin.grantSubscription({
            userId,
            planCode,
            billingCycle: billingCycle as "monthly" | "yearly" | "manual",
            currentPeriodEnd: periodEnd,
            reason,
        });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
    revalidatePath("/portal/subscriptions");
    revalidatePath("/portal/users");
    return { status: "saved" };
}

export async function updateSubscriptionAction(_state: MutationState, formData: FormData): Promise<MutationState> {
    const subscriptionId = String(formData.get("subscriptionId") ?? "");
    const action = String(formData.get("action") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!subscriptionId || !reason || !["cancel", "resume", "pause", "expire"].includes(action)) {
        return { status: "error" };
    }

    const { api } = await requireAdmin();
    try {
        await api.admin.updateSubscription(subscriptionId, {
            action: action as "cancel" | "resume" | "pause" | "expire",
            reason,
        });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
    revalidatePath("/portal/subscriptions");
    return { status: "saved" };
}

export async function confirmOrderAction(_state: MutationState, formData: FormData): Promise<MutationState> {
    const orderId = String(formData.get("orderId") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!orderId || !reason) return { status: "error" };

    const { api } = await requireAdmin();
    try {
        await api.admin.confirmOrder(orderId, { reason });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
    revalidatePath("/portal/subscriptions");
    return { status: "saved" };
}

export async function cancelOrderAction(_state: MutationState, formData: FormData): Promise<MutationState> {
    const orderId = String(formData.get("orderId") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!orderId || !reason) return { status: "error" };

    const { api } = await requireAdmin();
    try {
        await api.admin.cancelOrder(orderId, { reason });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
    revalidatePath("/portal/subscriptions");
    return { status: "saved" };
}
