"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError } from "@zentrix/package-api_client";
import type { MutationState } from "@/app/actions/types";
import { requireAdmin } from "@/lib/admin-session";

export async function saveEnvironmentAction(
    _state: { status?: "saved" | "error" },
    formData: FormData
): Promise<MutationState> {
    const environmentKey = String(formData.get("environmentKey") ?? "").trim();
    const displayName = String(formData.get("displayName") ?? "").trim();
    const category = String(formData.get("category") ?? "");
    const pythonVersion = String(formData.get("pythonVersion") ?? "").trim();
    const imageDigest = String(formData.get("imageDigest") ?? "").trim();
    const dependencyLock = String(formData.get("dependencyLock") ?? "");
    if (!environmentKey || !displayName || !["python_basic", "data_analysis"].includes(category)) {
        return { status: "error" as const };
    }

    const { api } = await requireAdmin();
    try {
        await api.admin.saveEnvironment({
            environmentKey,
            displayName,
            category: category as "python_basic" | "data_analysis",
            pythonVersion,
            imageDigest,
            dependencyLock,
        });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" as const };
        throw error;
    }
    revalidatePath("/portal/runtime");
    revalidatePath(`/portal/runtime/environments/${environmentKey}`);
    return { status: "saved" as const };
}

export async function setEnvironmentStatusAction(
    _state: { status?: "saved" | "error" },
    formData: FormData
): Promise<MutationState> {
    const environmentKey = String(formData.get("environmentKey") ?? "").trim();
    const status = String(formData.get("status") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!environmentKey || !["active", "unverified", "retired"].includes(status) || !reason) {
        return { status: "error" as const };
    }

    const { api } = await requireAdmin();
    try {
        await api.admin.setEnvironmentStatus(environmentKey, {
            status: status as "active" | "unverified" | "retired",
            reason,
        });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" as const };
        throw error;
    }
    revalidatePath("/portal/runtime");
    revalidatePath(`/portal/runtime/environments/${environmentKey}`);
    revalidatePath("/portal/settings");
    return { status: "saved" as const };
}

export async function updateRuntimeSettingAction(
    _state: { status?: "saved" | "error" },
    formData: FormData
): Promise<MutationState> {
    const key = String(formData.get("settingKey") ?? "").trim();
    const reason = String(formData.get("reason") ?? "").trim();
    let value: unknown;
    try {
        value = JSON.parse(String(formData.get("settingValue") ?? "null"));
    } catch {
        return { status: "error" as const };
    }
    if (!key || !reason || value === null) return { status: "error" as const };

    const { api } = await requireAdmin();
    try {
        await api.admin.updateRuntimeSetting({ key, value, reason });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" as const };
        throw error;
    }
    revalidatePath("/portal/runtime");
    revalidatePath("/portal/settings");
    return { status: "saved" as const };
}
