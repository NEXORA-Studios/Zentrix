"use server";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/package-api_client";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/package-api_client/server";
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
        profile = await session.login("teacher", username, password);
    } catch (error) {
        if (error instanceof ApiClientError) {
            if (error.code === "wrong_role") return { errorCode: "wrongRole" };
            if (error.code === "unavailable" || error.status === 0 || error.status >= 500) return { errorCode: "unavailable" };
        }
        return { errorCode: "invalid" };
    }

    if (profile.must_change_password) redirect(siteChangePasswordUrl("teacher"));
    redirect("/portal");
}

export async function signOutAction() {
    const session = createRequestApi();
    try {
        await session.logout();
    } finally {
        redirect(siteLoginUrl("teacher"));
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

export type RegisterState = { status?: "ok" | "error"; message?: string };

export async function registerAction(formData: FormData): Promise<RegisterState> {
    const username = String(formData.get("username") ?? "")
        .trim()
        .toLowerCase();
    const displayName = String(formData.get("displayName") ?? "").trim();
    const email = String(formData.get("email") ?? "")
        .trim()
        .toLowerCase();
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");
    if (!/^[a-z0-9._-]{3,40}$/.test(username) || !displayName || !email || password.length < 8) {
        return { status: "error", message: "请检查用户名、姓名、邮箱和密码格式。" };
    }
    if (password !== confirmation) return { status: "error", message: "两次输入的密码不一致。" };

    const session = createRequestApi();
    try {
        const result = await session.api.auth.register({
            mode: "open",
            username,
            displayName,
            email,
            password,
        });
        return { status: "ok", message: result.message };
    } catch (error) {
        if (error instanceof ApiClientError) {
            return { status: "error", message: error.message || "注册暂时无法完成，请稍后重试。" };
        }
        throw error;
    }
}
