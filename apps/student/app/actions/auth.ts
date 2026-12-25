"use server";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/package-api_client";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/package-api_client/server";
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

    if (profile.must_change_password) redirect(siteChangePasswordUrl("student"));
    redirect("/");
}

export async function signOutAction() {
    const session = createRequestApi();
    try {
        await session.logout();
    } finally {
        redirect(siteLoginUrl("student"));
    }
}

export type RegisterState = { status?: "ok" | "error"; message?: string };

export async function registerStudentAction(formData: FormData): Promise<RegisterState> {
    const username = String(formData.get("username") ?? "")
        .trim()
        .toLowerCase();
    const displayName = String(formData.get("displayName") ?? "").trim();
    const registrationKey = String(formData.get("registrationKey") ?? "")
        .trim()
        .toUpperCase();
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");
    if (!/^[a-z0-9._-]{3,40}$/.test(username) || !displayName || password.length < 8) {
        return { status: "error", message: "请检查用户名、姓名和密码格式。" };
    }
    if (!/^[A-Z0-9]{6,16}$/.test(registrationKey)) {
        return { status: "error", message: "请填写老师提供的注册 Key。" };
    }
    if (password !== confirmation) return { status: "error", message: "两次输入的密码不一致。" };

    const session = createRequestApi();
    try {
        const result = await session.api.auth.register({
            mode: "unified",
            username,
            displayName,
            password,
            registrationKey,
        });
        return { status: "ok", message: result.message };
    } catch (error) {
        if (error instanceof ApiClientError) {
            return { status: "error", message: error.message || "注册暂时无法完成，请稍后重试。" };
        }
        throw error;
    }
}
