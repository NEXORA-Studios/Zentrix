"use server";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/api-client";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/api-client/server";
import { createRequestApi } from "@/lib/api";

export type LoginState = { errorCode?: "invalid" | "unavailable" | "wrongRole" };

export async function loginAction(_state: LoginState, formData: FormData): Promise<LoginState> {
    const username = String(formData.get("username") ?? "")
        .trim()
        .toLowerCase();
    const password = String(formData.get("password") ?? "");
    if (!/^[a-z0-9._-]{3,40}$/.test(username) || password.length < 1 || password.length > 256) {
        return { errorCode: "invalid" };
    }

    const session = createRequestApi();
    let profile;
    try {
        profile = await session.login("moderator", username, password);
    } catch (error) {
        if (error instanceof ApiClientError) {
            if (error.code === "wrong_role") return { errorCode: "wrongRole" };
            if (error.code === "unavailable" || error.status === 0 || error.status >= 500) return { errorCode: "unavailable" };
        }
        return { errorCode: "invalid" };
    }

    if (profile.must_change_password) redirect(siteChangePasswordUrl("moderator"));
    redirect("/portal");
}

export async function signOutAction() {
    const session = createRequestApi();
    try {
        await session.logout();
    } finally {
        redirect(siteLoginUrl("moderator"));
    }
}

export type ChangePasswordState = { errorCode?: "mismatch" | "invalid" | "failed" };

export async function changePasswordAction(_state: ChangePasswordState, formData: FormData): Promise<ChangePasswordState> {
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");
    if (password.length < 8 || password.length > 256) return { errorCode: "invalid" };
    if (password !== confirmation) return { errorCode: "mismatch" };

    const session = createRequestApi();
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
