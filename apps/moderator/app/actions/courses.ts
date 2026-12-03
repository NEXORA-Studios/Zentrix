"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-session";

export async function reviewCourseAction(_state: { status?: "saved" | "error" }, formData: FormData) {
    const versionId = String(formData.get("versionId") ?? "");
    const action = String(formData.get("action") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!versionId || !["approve", "return"].includes(action) || (action === "return" && !reason))
        return { status: "error" as const };
    try {
        const { supabase } = await requireAdmin();
        const { error } = await supabase.rpc("admin_review_course", {
            p_version_id: versionId,
            p_action: action,
            p_reason: reason || null,
        });
        if (error) return { status: "error" as const };
        revalidatePath("/courses");
        revalidatePath(`/courses/${versionId}`);
        return { status: "saved" as const };
    } catch {
        return { status: "error" as const };
    }
}

export async function setCourseStatusAction(_state: { status?: "saved" | "error" }, formData: FormData) {
    const courseId = String(formData.get("courseId") ?? "");
    const status = String(formData.get("status") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!courseId || !["published", "withdrawn"].includes(status) || !reason) return { status: "error" as const };
    try {
        const { supabase } = await requireAdmin();
        const { error } = await supabase.rpc("admin_set_course_status", {
            p_course_id: courseId,
            p_status: status,
            p_reason: reason,
        });
        if (error) return { status: "error" as const };
        revalidatePath("/courses");
        revalidatePath(`/courses/${courseId}`);
        return { status: "saved" as const };
    } catch {
        return { status: "error" as const };
    }
}

export async function setOfferingStatusAction(_state: { status?: "saved" | "error" }, formData: FormData) {
    const offeringId = String(formData.get("offeringId") ?? "");
    const status = String(formData.get("status") ?? "disabled");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!offeringId || !["active", "disabled"].includes(status) || !reason) return { status: "error" as const };
    try {
        const { supabase } = await requireAdmin();
        const { error } = await supabase.rpc("admin_set_offering_status", {
            p_offering_id: offeringId,
            p_status: status,
            p_reason: reason,
        });
        if (error) return { status: "error" as const };
        revalidatePath("/courses");
        return { status: "saved" as const };
    } catch {
        return { status: "error" as const };
    }
}
