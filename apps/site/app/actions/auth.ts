"use server";

import { redirect } from "next/navigation";
import type { AuthLoginState, ChangePasswordFormState } from "@zentrix/app-shell";
import { ApiClientError } from "@zentrix/api-client";
import type { AccountMode, AppKey, Role } from "@zentrix/api-client/types";

import { createRequestApi } from "@/lib/api";
import { allowedPortals, isPortal, PORTAL_ROLES, portalUrl } from "@/lib/portals";

const USERNAME = /^[a-z0-9._-]{3,40}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function loginErrorCode(error: unknown): NonNullable<AuthLoginState["errorCode"]> {
    if (error instanceof ApiClientError) {
        if (error.code === "invalid_credentials" || error.code === "wrong_role") return "invalid";
        if (error.code === "unavailable" || error.status === 0 || error.status >= 500) return "unavailable";
    }
    return "unavailable";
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
        return { errorCode: loginErrorCode(error) };
    }

    await session.store.write(result.session);
    if (result.profile.must_change_password) {
        const params = new URLSearchParams({ mode });
        if (portal) params.set("portal", portal);
        redirect(`/auth/change-password?${params.toString()}`);
    }
    const roles: Role[] = result.profile.roles ?? [result.profile.role];
    if (!roles.length) redirect("/auth/roles");

    if (portal) {
        if (!roles.includes(PORTAL_ROLES[portal])) {
            redirect(`/auth/login?portal=${portal}&mode=${mode}&status=wrong-role`);
        }
        redirect(portalUrl(portal));
    }

    const portals = allowedPortals(roles);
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
    return {
        status: "ok",
        message: "确认邮件已发送，请到邮箱点击确认链接后再登录；登录后将进入角色选择页面。",
    };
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
        const result = await session.api.auth.resendConfirmation({ email });
        return { status: "ok", message: result.message };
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
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");
    if (password.length < 8 || password.length > 256) return { errorCode: "invalid" };
    if (password !== confirmation) return { errorCode: "mismatch" };

    const session = createRequestApi();
    try {
        await session.api.auth.changePassword({ password });
    } catch (error) {
        if (error instanceof ApiClientError) {
            if (error.code === "invalid_request") return { errorCode: "invalid" };
            return { errorCode: "failed" };
        }
        return { errorCode: "failed" };
    }
    const mode = formData.get("mode") === "open" ? "open" : "unified";
    const rawPortal = String(formData.get("portal") ?? "");
    const params = new URLSearchParams({ mode });
    if (isPortal(rawPortal)) params.set("portal", rawPortal);
    redirect(`/auth/login?${params.toString()}`);
}
