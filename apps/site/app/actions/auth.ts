"use server";

import { redirect } from "next/navigation";
import type { AuthLoginState, ChangePasswordFormState } from "@zentrix/package-app_shell";
import { ApiClientError } from "@zentrix/package-api_client";
import type { AccountMode, AppKey, Profile } from "@zentrix/package-api_client/types";

import { createRequestApi } from "@/lib/api";
import { allowedPortals, isPortal, portalUrl } from "@/lib/portals";

const USERNAME = /^[a-z0-9._-]{3,40}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function loginError(error: unknown): AuthLoginState {
    if (error instanceof ApiClientError) {
        const message = error.message?.trim() || undefined;
        if (error.code === "invalid_credentials" || error.code === "wrong_role") {
            return { errorCode: "invalid" };
        }
        return {
            errorCode: "unavailable",
            message: message ?? `当前无法登录（${error.code}${error.status ? ` · ${error.status}` : ""}）`,
        };
    }
    return {
        errorCode: "unavailable",
        message: error instanceof Error && error.message.trim() ? error.message : undefined,
    };
}

export async function loginAction(_state: AuthLoginState, formData: FormData): Promise<AuthLoginState> {
    const identifier = String(formData.get("username") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const rawPortal = String(formData.get("portal") ?? "");
    const portal: AppKey | undefined = isPortal(rawPortal) ? rawPortal : undefined;
    const mode: AccountMode = formData.get("mode") === "open" ? "open" : "unified";
    const normalized = mode === "open" ? identifier.toLowerCase() : identifier.toLowerCase();

    if (mode === "unified" ? !USERNAME.test(normalized) : !EMAIL.test(normalized)) {
        return { errorCode: "invalid" };
    }
    if (password.length < 1 || password.length > 256) return { errorCode: "invalid" };

    const session = createRequestApi();
    let result;
    try {
        result = await session.api.auth.login({
            username: normalized,
            password,
            mode,
        });
    } catch (error) {
        console.error("[site] login failed", error);
        return loginError(error);
    }

    await session.store.write(result.session);
    if (result.profile.must_change_password) {
        const params = new URLSearchParams({ mode });
        if (portal) params.set("portal", portal);
        redirect(`/auth/change-password?${params.toString()}`);
    }
    const allowed = allowedPortals(result.profile);
    if (!allowed.length) redirect("/auth/roles");

    if (portal) {
        if (!allowed.includes(portal)) {
            redirect(`/auth/login?portal=${portal}&mode=${mode}&status=wrong-role`);
        }
        redirect(portalUrl(portal));
    }

    const portals = allowed;
    const onlyPortal = portals.length === 1 ? portals[0] : undefined;
    if (onlyPortal) redirect(portalUrl(onlyPortal));
    redirect(`/auth/login?mode=${mode}`);
}

export type SiteRegisterState = { status?: "ok" | "error"; message?: string };

export async function registerAction(formData: FormData): Promise<SiteRegisterState> {
    const mode: AccountMode = formData.get("mode") === "open" ? "open" : "unified";
    const username = String(formData.get("username") ?? "")
        .trim()
        .toLowerCase();
    const displayName = String(formData.get("displayName") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");

    if (!USERNAME.test(username) || !displayName || password.length < 8) {
        return { status: "error", message: "请检查用户名、姓名和密码格式。" };
    }
    if (password !== confirmation) return { status: "error", message: "两次输入的密码不一致。" };

    const session = createRequestApi();
    let result;
    try {
        if (mode === "unified") {
            const registrationKey = String(formData.get("registrationKey") ?? "")
                .trim()
                .toUpperCase();
            if (!/^[A-Z0-9]{6,16}$/.test(registrationKey)) {
                return { status: "error", message: "请填写老师提供的注册 Key。" };
            }
            result = await session.api.auth.register({
                mode,
                username,
                displayName,
                password,
                registrationKey,
            });
        } else {
            const email = String(formData.get("email") ?? "")
                .trim()
                .toLowerCase();
            if (!EMAIL.test(email)) return { status: "error", message: "请填写有效的邮箱地址。" };
            result = await session.api.auth.register({
                mode,
                username,
                displayName,
                email,
                password,
            });
        }
    } catch (error) {
        if (error instanceof ApiClientError) {
            return { status: "error", message: error.message || "注册暂时无法完成，请稍后重试。" };
        }
        throw error;
    }

    if (result.status === "active") {
        try {
            const login = await session.api.auth.login({ username, password, mode });
            await session.store.write(login.session);
            redirect("/auth/roles");
        } catch (error) {
            if (error instanceof ApiClientError) {
                return { status: "ok", message: result.message };
            }
            throw error;
        }
    }
    if (result.status === "verification_sent" && mode === "open") {
        const email = String(formData.get("email") ?? "")
            .trim()
            .toLowerCase();
        redirect(`/auth/verify-email?email=${encodeURIComponent(email)}`);
    }

    return { status: "ok", message: result.message };
}

export async function verifyEmailAction(_state: ResendState, formData: FormData): Promise<ResendState> {
    const email = String(formData.get("email") ?? "")
        .trim()
        .toLowerCase();
    const token = String(formData.get("token") ?? "").trim();
    if (!EMAIL.test(email)) return { status: "error", message: "请填写有效的邮箱地址。" };
    if (!/^[0-9]{8}$/.test(token)) return { status: "error", message: "请输入 8 位邮箱验证码。" };

    const session = createRequestApi();
    try {
        await session.api.auth.verifyEmail({ email, token });
        redirect("/auth/login?mode=open&status=verified");
    } catch (error) {
        if (error instanceof ApiClientError) {
            return { status: "error", message: error.message || "验证码无效或已过期，请重试。" };
        }
        throw error;
    }
}

export async function activateRoleAction(formData: FormData): Promise<void> {
    const role = String(formData.get("role") ?? "");
    if (role !== "student" && role !== "teacher") redirect(`/auth/roles?error=${encodeURIComponent("无效的角色")}`);

    const session = createRequestApi();
    try {
        await session.api.roles.activate({ role });
    } catch (error) {
        if (error instanceof ApiClientError) {
            redirect(`/auth/roles?error=${encodeURIComponent(error.message || "角色激活失败")}`);
        }
        throw error;
    }
    redirect(portalUrl(role === "student" ? "student" : "teacher"));
}

export type ResendState = { status?: "ok" | "error"; message?: string };

export async function resendConfirmationAction(_state: ResendState, formData: FormData): Promise<ResendState> {
    const email = String(formData.get("email") ?? "")
        .trim()
        .toLowerCase();
    if (!EMAIL.test(email)) return { status: "error", message: "请填写有效的邮箱地址。" };
    const session = createRequestApi();
    try {
        await session.api.auth.resendConfirmation({ email });
        redirect(`/auth/verify-email?email=${encodeURIComponent(email)}`);
    } catch (error) {
        if (error instanceof ApiClientError) {
            return { status: "error", message: error.message || "发送失败，请稍后重试。" };
        }
        throw error;
    }
}

export async function logoutAction(): Promise<void> {
    const session = createRequestApi();
    await session.logout();
    redirect("/auth/login");
}

export async function changePasswordAction(
    _previous: ChangePasswordFormState,
    formData: FormData
): Promise<ChangePasswordFormState> {
    const currentPassword = String(formData.get("currentPassword") ?? "");
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");
    if (!currentPassword) return { errorCode: "current", message: "请输入当前密码。" };
    if (password.length < 8 || password.length > 256) {
        return { errorCode: "invalid", message: "新密码长度需为 8–256 位。" };
    }
    if (password !== confirmation) return { errorCode: "mismatch", message: "两次输入的密码不一致。" };

    const session = createRequestApi();
    try {
        await session.api.auth.changePassword({ password, currentPassword });
    } catch (error) {
        if (error instanceof ApiClientError) {
            const message = error.message?.trim() || undefined;
            if (error.code === "invalid_request") {
                const normalizedMessage = (message ?? "").toLowerCase();
                const currentIssue =
                    normalizedMessage.includes("current password") ||
                    normalizedMessage.includes("current_password") ||
                    normalizedMessage.includes("invalid credentials") ||
                    normalizedMessage.includes("当前密码不正确") ||
                    normalizedMessage.includes("请输入当前密码");
                return {
                    errorCode: currentIssue ? "current" : "invalid",
                    message: message ?? "新密码不符合要求。",
                };
            }
            if (error.code === "unavailable" || error.status === 0) {
                return { errorCode: "failed", message: "当前无法修改密码，请稍后重试。" };
            }
            return { errorCode: "failed", message: message ?? "密码更新失败，请稍后重试。" };
        }
        return { errorCode: "failed", message: "密码更新失败，请稍后重试。" };
    }

    const mode = formData.get("mode") === "open" ? "open" : "unified";
    const rawPortal = String(formData.get("portal") ?? "");

    // 只有显式带 portal 参数时才直接进入对应子站；否则回主站中转页选择入口。
    if (isPortal(rawPortal)) {
        let profile: Profile | null;
        try {
            profile = await session.profile();
        } catch {
            profile = null;
        }
        if (profile) {
            const allowed = allowedPortals(profile);
            if (!allowed.includes(rawPortal)) {
                redirect(`/auth/login?portal=${rawPortal}&mode=${mode}&status=wrong-role`);
            }
            redirect(portalUrl(rawPortal));
        }
    }

    const params = new URLSearchParams({ mode });
    if (isPortal(rawPortal)) params.set("portal", rawPortal);
    redirect(`/auth/login?${params.toString()}`);
}
