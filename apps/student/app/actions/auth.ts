"use server";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/api-client";
import { createRequestApi } from "@/lib/api";

export type LoginErrorCode = "invalid" | "unavailable" | "wrongRole";
export type LoginState = { errorCode?: LoginErrorCode };

export async function loginAction(_previousState: LoginState, formData: FormData): Promise<LoginState> {
    const username = String(formData.get("username") ?? "")
        .trim()
        .toLowerCase();
    const password = String(formData.get("password") ?? "");

    if (!/^[a-z0-9._-]{3,40}$/.test(username) || password.length === 0 || password.length > 256) {
        return { errorCode: "invalid" };
    }

    const session = createRequestApi();
    let profile;
    try {
        profile = await session.login("student", username, password);
    } catch (error) {
        if (error instanceof ApiClientError) {
            if (error.code === "wrong_role") return { errorCode: "wrongRole" };
            if (error.code === "unavailable" || error.status === 0 || error.status >= 500) return { errorCode: "unavailable" };
        }
        return { errorCode: "invalid" };
    }

    if (profile.must_change_password) redirect("/change-password");
    redirect("/");
}

export async function signOutAction() {
    const session = createRequestApi();
    try {
        await session.logout();
    } finally {
        redirect("/auth/login");
    }
}
