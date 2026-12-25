"use server";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/package-api_client";
import { requireStudentPasswordChange } from "@/lib/student-session";

export type ChangePasswordState = { errorCode?: "mismatch" | "invalid" | "failed" };

export async function changePasswordAction(
    _previousState: ChangePasswordState,
    formData: FormData
): Promise<ChangePasswordState> {
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");
    if (password.length < 8 || password.length > 256) return { errorCode: "invalid" };
    if (password !== confirmation) return { errorCode: "mismatch" };

    const session = await requireStudentPasswordChange();
    try {
        await session.api.auth.changePassword({ password });
    } catch (error) {
        if (error instanceof ApiClientError) {
            if (error.code === "unavailable" || error.status === 0) return { errorCode: "failed" };
            if (error.code === "invalid_request") return { errorCode: "invalid" };
        }
        return { errorCode: "failed" };
    }

    redirect("/portal");
}
