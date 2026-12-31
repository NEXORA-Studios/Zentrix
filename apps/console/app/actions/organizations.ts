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

export async function saveOrganizationAction(_state: MutationState, formData: FormData): Promise<MutationState> {
    const organizationId = String(formData.get("organizationId") ?? "").trim() || null;
    const name = String(formData.get("name") ?? "").trim();
    const seatRaw = String(formData.get("seatLimit") ?? "").trim();
    const seatLimit = seatRaw === "" ? null : Number(seatRaw);
    const billingContact = String(formData.get("billingContact") ?? "").trim();
    const reason = String(formData.get("reason") ?? "").trim();
    if (!name || !reason || (seatLimit !== null && (!Number.isSafeInteger(seatLimit) || seatLimit < 1))) {
        return { status: "error" };
    }

    const { api } = await requireAdmin();
    try {
        await api.admin.saveOrganization({ organizationId, name, seatLimit, billingContact, reason });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
    revalidatePath("/workspace/console/organizations");
    if (organizationId) revalidatePath(`/workspace/console/organizations/${organizationId}`);
    return { status: "saved" };
}

export async function setOrganizationMemberAction(_state: MutationState, formData: FormData): Promise<MutationState> {
    const organizationId = String(formData.get("organizationId") ?? "");
    const userId = String(formData.get("userId") ?? "");
    const assign = String(formData.get("assign") ?? "") === "true";
    const reason = String(formData.get("reason") ?? "").trim();
    if (!organizationId || !userId || !reason) return { status: "error" };

    const { api } = await requireAdmin();
    try {
        await api.admin.setOrganizationMember(organizationId, { userId, assign, reason });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
    revalidatePath("/workspace/console/organizations");
    revalidatePath(`/workspace/console/organizations/${organizationId}`);
    revalidatePath("/workspace/console/subscriptions");
    return { status: "saved" };
}

export async function grantOrgSubscriptionAction(_state: MutationState, formData: FormData): Promise<MutationState> {
    const organizationId = String(formData.get("organizationId") ?? "");
    const planCode = String(formData.get("planCode") ?? "");
    const billingCycle = String(formData.get("billingCycle") ?? "manual");
    const reason = String(formData.get("reason") ?? "").trim();
    const periodEnd = parsePeriodEnd(String(formData.get("currentPeriodEnd") ?? ""));
    if (
        !organizationId ||
        !planCode ||
        !reason ||
        !["monthly", "yearly", "manual"].includes(billingCycle) ||
        periodEnd === "invalid"
    ) {
        return { status: "error" };
    }

    const { api } = await requireAdmin();
    try {
        await api.admin.grantSubscription({
            organizationId,
            planCode,
            billingCycle: billingCycle as "monthly" | "yearly" | "manual",
            currentPeriodEnd: periodEnd,
            reason,
        });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
    revalidatePath("/workspace/console/organizations");
    revalidatePath(`/workspace/console/organizations/${organizationId}`);
    revalidatePath("/workspace/console/subscriptions");
    return { status: "saved" };
}

export async function setOrganizationManagerAction(_state: MutationState, formData: FormData): Promise<MutationState> {
    const organizationId = String(formData.get("organizationId") ?? "");
    const userId = String(formData.get("userId") ?? "");
    const isManager = String(formData.get("isManager") ?? "") === "true";
    const reason = String(formData.get("reason") ?? "").trim();
    if (!organizationId || !userId || !reason) return { status: "error" };

    const { api } = await requireAdmin();
    try {
        await api.admin.setOrganizationManager(organizationId, { userId, isManager, reason });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
    revalidatePath("/workspace/console/organizations");
    revalidatePath(`/workspace/console/organizations/${organizationId}`);
    return { status: "saved" };
}

export async function resolveOrganizationRequestAction(_state: MutationState, formData: FormData): Promise<MutationState> {
    const requestId = String(formData.get("requestId") ?? "");
    const approve = String(formData.get("approve") ?? "") === "true";
    const note = String(formData.get("note") ?? "").trim();
    if (!requestId) return { status: "error" };

    const { api } = await requireAdmin();
    try {
        await api.admin.resolveOrganizationRequest(requestId, { approve, note: note || null });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
    revalidatePath("/workspace/console/organizations");
    revalidatePath("/workspace/console/subscriptions");
    return { status: "saved" };
}
