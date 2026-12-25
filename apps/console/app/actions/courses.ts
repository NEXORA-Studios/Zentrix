"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError } from "@zentrix/package-api_client";
import type { MutationState } from "@/app/actions/types";
import { requireAdmin } from "@/lib/admin-session";

export async function reviewCourseAction(_state: { status?: "saved" | "error" }, formData: FormData): Promise<MutationState> {
    const versionId = String(formData.get("versionId") ?? "");
    const action = String(formData.get("action") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!versionId || !["approve", "return"].includes(action) || (action === "return" && !reason)) {
        return { status: "error" as const };
    }

    const { api } = await requireAdmin();
    try {
        await api.admin.reviewCourse(versionId, {
            action: action as "approve" | "return",
            reason: reason || null,
        });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" as const };
        throw error;
    }
    revalidatePath("/portal/courses");
    revalidatePath(`/portal/courses/${versionId}`);
    return { status: "saved" as const };
}

export async function setCourseStatusAction(
    _state: { status?: "saved" | "error" },
    formData: FormData
): Promise<MutationState> {
    const courseId = String(formData.get("courseId") ?? "");
    const status = String(formData.get("status") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!courseId || !["published", "withdrawn"].includes(status) || !reason) return { status: "error" as const };

    const { api } = await requireAdmin();
    try {
        await api.admin.setCourseStatus(courseId, { status, reason });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" as const };
        throw error;
    }
    revalidatePath("/portal/courses");
    revalidatePath(`/portal/courses/${courseId}`);
    return { status: "saved" as const };
}

export async function setOfferingStatusAction(
    _state: { status?: "saved" | "error" },
    formData: FormData
): Promise<MutationState> {
    const offeringId = String(formData.get("offeringId") ?? "");
    const status = String(formData.get("status") ?? "disabled");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!offeringId || !["active", "disabled"].includes(status) || !reason) return { status: "error" as const };

    const { api } = await requireAdmin();
    try {
        await api.admin.setOfferingStatus(offeringId, { status, reason });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" as const };
        throw error;
    }
    revalidatePath("/portal/courses");
    return { status: "saved" as const };
}
