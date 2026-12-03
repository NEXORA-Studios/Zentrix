"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-session";

export async function saveEnvironmentAction(_state: { status?: "saved" | "error" }, formData: FormData) {
    const environmentKey = String(formData.get("environmentKey") ?? "").trim();
    const displayName = String(formData.get("displayName") ?? "").trim();
    const category = String(formData.get("category") ?? "");
    const pythonVersion = String(formData.get("pythonVersion") ?? "").trim();
    const imageDigest = String(formData.get("imageDigest") ?? "").trim();
    const dependencyLock = String(formData.get("dependencyLock") ?? "");
    if (!environmentKey || !displayName || !["python_basic", "data_analysis"].includes(category))
        return { status: "error" as const };
    try {
        const { supabase } = await requireAdmin();
        const { error } = await supabase.rpc("admin_upsert_environment", {
            p_environment_key: environmentKey,
            p_display_name: displayName,
            p_category: category,
            p_python_version: pythonVersion,
            p_image_digest: imageDigest,
            p_dependency_lock: dependencyLock,
        });
        if (error) return { status: "error" as const };
        revalidatePath("/runtime");
        return { status: "saved" as const };
    } catch {
        return { status: "error" as const };
    }
}

export async function updateRuntimeSettingAction(_state: { status?: "saved" | "error" }, formData: FormData) {
    const key = String(formData.get("settingKey") ?? "").trim();
    const reason = String(formData.get("reason") ?? "").trim();
    let value: unknown;
    try {
        value = JSON.parse(String(formData.get("settingValue") ?? "null"));
    } catch {
        return { status: "error" as const };
    }
    if (!key || !reason || value === null) return { status: "error" as const };
    try {
        const { supabase } = await requireAdmin();
        const { error } = await supabase.rpc("admin_update_runtime_setting", {
            p_setting_key: key,
            p_setting_value: value,
            p_reason: reason,
        });
        if (error) return { status: "error" as const };
        revalidatePath("/runtime");
        return { status: "saved" as const };
    } catch {
        return { status: "error" as const };
    }
}
