import type { AppKey, LoginRequest, Profile, Role, Session } from "@zentrix/api-client/types";
import { authenticate } from "../auth";
import { errors, noContent, rawText, text } from "../http";
import type { PublicContext } from "../router";
import { anonClient, serviceClient, userClient } from "../supabase";

const APP_ROLE: Record<AppKey, Role> = { student: "student", teacher: "teacher", moderator: "admin" };
const USERNAME = /^[a-z0-9._-]{3,40}$/;

interface SupabaseSession {
    access_token: string;
    refresh_token: string;
    expires_at?: number;
    expires_in?: number;
}

function toSession(session: SupabaseSession): Session {
    const expiresAt = session.expires_at ? session.expires_at * 1000 : Date.now() + (session.expires_in ?? 3600) * 1000;
    return {
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresAt,
    };
}

async function revoke(accessToken: string) {
    try {
        await serviceClient().auth.admin.signOut(accessToken, "local");
    } catch {
        // 撤销失败不应掩盖真正的登录错误。
    }
}

interface ProfileRow {
    user_id: string;
    username: string;
    display_name: string;
    role: string;
    status: string;
    must_change_password: boolean;
}

export async function login(ctx: PublicContext) {
    const body = await ctx.body<LoginRequest>();
    const username = text(body.username, "username", { max: 40 }).toLowerCase();
    const password = rawText(body.password, "password", { max: 256 });
    const app = body.app;

    if (!USERNAME.test(username) || !password) throw errors.invalidCredentials();
    if (app !== "student" && app !== "teacher" && app !== "moderator") {
        throw errors.invalid("app must be student, teacher or moderator");
    }

    const { data, error } = await anonClient().auth.signInWithPassword({
        email: `${username}@app.zentrix`,
        password,
    });
    if (error || !data.user || !data.session) throw errors.invalidCredentials();

    const session = toSession(data.session as SupabaseSession);
    const { data: profileData, error: profileError } = await userClient(session.accessToken).rpc("get_my_profile");
    const row = (Array.isArray(profileData) ? profileData[0] : profileData) as ProfileRow | null;

    if (profileError || !row || row.user_id !== data.user.id || row.status !== "active") {
        await revoke(session.accessToken);
        throw errors.invalidCredentials();
    }
    if (row.role !== APP_ROLE[app]) {
        await revoke(session.accessToken);
        throw errors.wrongRole();
    }

    const profile: Profile = {
        user_id: row.user_id,
        username: row.username,
        display_name: row.display_name,
        role: row.role as Role,
        status: "active",
        must_change_password: Boolean(row.must_change_password),
    };
    return { session, profile };
}

export async function refresh(ctx: PublicContext) {
    const body = await ctx.body<{ refreshToken?: unknown }>();
    const refreshToken = text(body.refreshToken, "refreshToken", { max: 4096 });
    const { data, error } = await anonClient().auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) throw errors.unauthorized("Session expired");
    return { session: toSession(data.session as SupabaseSession) };
}

export async function logout(ctx: PublicContext) {
    const principal = await authenticate(ctx.request, { allowPasswordChange: true });
    await revoke(principal.token);
    return noContent();
}

export async function me(ctx: PublicContext) {
    const principal = await authenticate(ctx.request, { allowPasswordChange: true });
    return { profile: principal.profile };
}

/**
 * 修改密码：用户侧改密 + 清除 must_change_password + 写审计。
 * 后两步需要 service_role（profiles.must_change_password 与 audit_events 对 authenticated 无 grant）。
 */
export async function changePassword(ctx: PublicContext) {
    const principal = await authenticate(ctx.request, { allowPasswordChange: true });
    const body = await ctx.body<{ password?: unknown }>();
    const password = rawText(body.password, "password", { max: 256 });
    if (password.length < 8) throw errors.invalid("password must be at least 8 characters");

    const { error } = await principal.supabase.auth.updateUser({ password });
    if (error) throw errors.invalid("Password cannot be changed");

    const admin = principal.admin();
    const { error: profileError } = await admin
        .from("profiles")
        .update({ must_change_password: false, updated_at: new Date().toISOString() })
        .eq("user_id", principal.profile.user_id)
        .eq("status", "active");
    if (profileError) throw errors.internal("Password updated but the profile flag could not be cleared");

    const { error: auditError } = await admin.from("audit_events").insert({
        actor_id: principal.profile.user_id,
        action: "password_changed",
        object_type: "profile",
        object_id: principal.profile.user_id,
        result: "success",
    });
    if (auditError) throw errors.internal("Password updated but the audit record could not be written");

    return { status: "ok" as const };
}
