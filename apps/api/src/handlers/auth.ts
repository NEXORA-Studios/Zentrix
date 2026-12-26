import type { AppKey, LoginRequest, Profile, RegisterResult, Role, Session } from "@zentrix/package-api_client/types";
import { put, del } from "@vercel/blob";

import { authenticate } from "../auth";
import { errors, mapDbError, noContent, optionalText, rawText, text } from "../http";
import { normalizeRegistrationBody, requestIp } from "../registration";
import type { PublicContext } from "../router";
import { anonClient, serviceClient, updateUserPassword, userClient } from "../supabase";

const APP_ROLE: Record<AppKey, Role> = { student: "student", teacher: "teacher", admin: "admin", console: "console" };
const PASSWORD_ERROR_COPY: Record<string, string> = {
    current_password_required: "请输入当前密码以确认修改。",
    current_password_invalid: "当前密码不正确。",
    same_password: "新密码不能与当前密码相同。",
    weak_password: "新密码强度不足，请使用更复杂的密码。",
    over_password_rate_limit: "密码修改过于频繁，请稍后再试。",
    reauthentication_needed: "登录状态已过期，请重新登录后再修改密码。",
};
const USERNAME = /^[a-z0-9._-]{3,40}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    email: string | null;
    contact_email: string | null;
    avatar_url: string | null;
    account_mode: string;
    role: string;
    roles?: string[] | null;
    status: string;
    must_change_password: boolean;
    created_at: string;
}

export async function login(ctx: PublicContext) {
    const body = await ctx.body<LoginRequest>();
    const password = rawText(body.password, "password", { max: 256 });
    const app = body.app;
    if (!password) throw errors.invalidCredentials();
    if (app !== undefined && app !== "student" && app !== "teacher" && app !== "admin" && app !== "console") {
        throw errors.invalid("app must be student, teacher, admin or console");
    }

    // 两种账户模式分离：统一账户用用户名（@app.zentrix），开放账户用真实邮箱。
    const mode: "unified" | "open" =
        body.mode === "open" || (body.mode === undefined && body.username.includes("@")) ? "open" : "unified";
    let email: string;
    if (mode === "open") {
        email = text(body.username, "email", { max: 254 }).toLowerCase();
        if (!EMAIL.test(email) || email.endsWith("@app.zentrix")) throw errors.invalidCredentials();
    } else {
        const username = text(body.username, "username", { max: 40 }).toLowerCase();
        if (!USERNAME.test(username)) throw errors.invalidCredentials();
        email = `${username}@app.zentrix`;
    }

    const { data, error } = await anonClient().auth.signInWithPassword({
        email,
        password,
    });
    if (error) {
        const message = error.message?.trim() ?? "";
        if (/invalid login credentials|invalid credentials/i.test(message)) throw errors.invalidCredentials();
        if (/email not confirmed|email.*not.*confirmed/i.test(message)) {
            throw errors.invalid("邮箱尚未验证，请先完成邮箱验证");
        }
        if (/rate limit|too many/i.test(message)) throw errors.rateLimited("登录尝试过于频繁，请稍后再试");
        if (/user is banned|banned/i.test(message)) throw errors.forbidden("账号已被停用，请联系管理员");
        throw errors.internal(message || "Login failed");
    }
    if (!data.user || !data.session) throw errors.invalidCredentials();

    const session = toSession(data.session as SupabaseSession);
    let profileQuery = await userClient(session.accessToken).rpc("get_my_profile");
    let row = (Array.isArray(profileQuery.data) ? profileQuery.data[0] : profileQuery.data) as ProfileRow | null;

    // 公开注册若需邮箱确认：资料与试用延迟到确认后首次登录时落库。
    if (!row && data.user.email_confirmed_at) {
        const admin = serviceClient();
        const { data: pending, error: pendingError } = await admin
            .from("pending_registrations")
            .select("user_id, username, display_name, email, primary_role, key_code")
            .eq("user_id", data.user.id)
            .maybeSingle<{
                user_id: string;
                username: string;
                display_name: string;
                email: string;
                primary_role: "student" | "teacher";
                key_code: string | null;
            }>();
        if (pendingError) {
            await revoke(session.accessToken);
            throw errors.internal("账号资料读取失败，请稍后重试");
        }
        if (pending) {
            const { error: completeError } = await admin.rpc("server_complete_registration", {
                p_user_id: pending.user_id,
                p_username: pending.username,
                p_display_name: pending.display_name,
                p_email: pending.email,
                p_primary_role: pending.primary_role,
                p_key_code: pending.key_code,
            });
            if (completeError) {
                await revoke(session.accessToken);
                throw registrationError(completeError);
            }
            const { error: deleteError } = await admin.from("pending_registrations").delete().eq("user_id", pending.user_id);
            if (deleteError) {
                await revoke(session.accessToken);
                throw errors.internal("账号初始化未完成，请稍后重试");
            }
            profileQuery = await userClient(session.accessToken).rpc("get_my_profile");
            row = (Array.isArray(profileQuery.data) ? profileQuery.data[0] : profileQuery.data) as ProfileRow | null;
        }
    }
    const profileError = profileQuery.error;

    if (profileError) {
        await revoke(session.accessToken);
        throw errors.internal("账号资料读取失败，请稍后重试");
    }
    if (!row || row.user_id !== data.user.id) {
        await revoke(session.accessToken);
        throw errors.invalidCredentials();
    }
    if (row.status !== "active") {
        await revoke(session.accessToken);
        throw errors.forbidden("账号已被停用，请联系管理员");
    }
    const primaryRole = row.role as Role;
    const roles = Array.isArray(row.roles) ? (row.roles as Role[]) : [primaryRole];
    if (app !== undefined && !roles.includes(APP_ROLE[app])) {
        await revoke(session.accessToken);
        throw errors.wrongRole();
    }

    const profile: Profile = {
        user_id: row.user_id,
        username: row.username,
        display_name: row.display_name,
        email: row.email ?? null,
        contact_email: row.contact_email ?? null,
        avatar_url: row.avatar_url ?? null,
        account_mode: row.account_mode === "open" ? "open" : "unified",
        role: primaryRole,
        roles,
        status: "active",
        must_change_password: Boolean(row.must_change_password),
        created_at: row.created_at,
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

function registrationError(error: unknown): Error {
    const message = String((error as { message?: unknown } | null)?.message ?? "");
    if (/Username is already taken/i.test(message)) return errors.conflict("用户名已被占用");
    if (/Email is already registered/i.test(message)) return errors.conflict("该邮箱已注册");
    if (/already used a trial/i.test(message)) return errors.conflict("该邮箱已经使用过试用");
    if (/Registration key is invalid/i.test(message)) return errors.invalid("注册 Key 不存在");
    if (/has been revoked/i.test(message)) return errors.invalid("注册 Key 已被撤销");
    if (/has expired/i.test(message)) return errors.invalid("注册 Key 已过期");
    if (/no remaining uses/i.test(message)) return errors.invalid("注册 Key 次数已用完");
    if (/席位已满/.test(message)) return errors.unavailable(message);
    return mapDbError(error);
}

export async function register(ctx: PublicContext): Promise<RegisterResult> {
    const body = await ctx.body<Record<string, unknown>>();
    const input = normalizeRegistrationBody(body);
    const admin = serviceClient();
    const ip = requestIp(ctx.request);

    const { data: allowed, error: limitError } = await admin.rpc("server_consume_registration_attempt", {
        p_ip: ip,
        p_limit: 5,
        p_window_seconds: 3600,
    });
    if (limitError) throw mapDbError(limitError);
    if (allowed !== true) throw errors.rateLimited("注册尝试过于频繁，请稍后再试");

    const { data: existingUsername, error: usernameError } = await admin
        .from("profiles")
        .select("user_id")
        .eq("username", input.username)
        .maybeSingle();
    if (usernameError) throw mapDbError(usernameError);
    if (existingUsername) throw errors.conflict("该用户名已被占用");

    const { data: pendingUsername, error: pendingUsernameError } = await admin
        .from("pending_registrations")
        .select("user_id, email")
        .eq("username", input.username)
        .maybeSingle();
    if (pendingUsernameError) throw mapDbError(pendingUsernameError);
    if (pendingUsername) {
        if (input.mode === "open" && input.email && pendingUsername.email?.toLowerCase() === input.email.toLowerCase()) {
            throw errors.conflict("该邮箱已有待确认注册，请查收确认邮件或重新发送确认邮件");
        }
        throw errors.conflict("该用户名已被占用");
    }

    if (input.mode === "unified") {
        const authEmail = `${input.username}@app.zentrix`;
        const { data: created, error: createError } = await admin.auth.admin.createUser({
            email: authEmail,
            password: input.password,
            email_confirm: true,
        });
        const createMessage = String(createError?.message ?? "");
        if (createError || !created.user) {
            if (/already|registered|exists|duplicate/i.test(createMessage)) throw errors.conflict("用户名已被占用");
            if (/password/i.test(createMessage)) throw errors.invalid("密码不符合要求");
            throw errors.invalid("注册暂时无法完成，请稍后重试");
        }
        const { error: dbError } = await admin.rpc("server_complete_registration", {
            p_user_id: created.user.id,
            p_username: input.username,
            p_display_name: input.displayName,
            p_email: null,
            p_primary_role: "student",
            p_key_code: input.registrationKey,
        });
        if (dbError) {
            try {
                await admin.auth.admin.deleteUser(created.user.id);
            } catch {
                // 清理失败不影响错误汇报；无 profile 的 auth 用户无法登录业务接口。
            }
            throw registrationError(dbError);
        }
        return { status: "active", message: "账号已开通，请使用用户名登录。" };
    }

    const email = input.email;
    if (!email) throw errors.invalid("email is required");
    const redirectTo = process.env.ZENTRIX_AUTH_REDIRECT_URL?.trim() || undefined;
    const { data, error } = await anonClient().auth.signUp({
        email,
        password: input.password,
        options: {
            ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
            data: { username: input.username, display_name: input.displayName },
        },
    });
    const signUpError = String(error?.message ?? "");
    if (error || !data.user) {
        if (/already|registered|exists/i.test(signUpError)) throw errors.conflict("该邮箱已注册");
        if (/rate limit|too many/i.test(signUpError)) throw errors.rateLimited("注册尝试过于频繁，请稍后再试");
        if (/password/i.test(signUpError)) throw errors.invalid("密码不符合要求");
        throw errors.invalid("注册暂时无法完成，请稍后重试");
    }
    if (data.user.identities && data.user.identities.length === 0) throw errors.conflict("该邮箱已注册");

    const confirmed = Boolean(data.user.email_confirmed_at || data.session);
    if (confirmed) {
        const { error: dbError } = await admin.rpc("server_complete_registration", {
            p_user_id: data.user.id,
            p_username: input.username,
            p_display_name: input.displayName,
            p_email: email,
            p_primary_role: "teacher",
            p_key_code: null,
        });
        if (dbError) {
            try {
                await admin.auth.admin.deleteUser(data.user.id);
            } catch {
                // 清理失败不影响错误汇报；无 profile 的 auth 用户无法登录业务接口。
            }
            throw registrationError(dbError);
        }
        return { status: "active", message: "注册成功，请登录。" };
    }

    const { error: pendingError } = await admin.from("pending_registrations").upsert(
        {
            user_id: data.user.id,
            username: input.username,
            display_name: input.displayName,
            email,
            primary_role: "teacher",
            key_code: null,
        },
        { onConflict: "user_id" }
    );
    if (pendingError) {
        try {
            await admin.auth.admin.deleteUser(data.user.id);
        } catch {
            // 同上。
        }
        if ((pendingError as { code?: string }).code === "23505") {
            throw errors.conflict("该用户名已被占用");
        }
        throw registrationError(pendingError);
    }
    return {
        status: "verification_sent",
        message: "确认邮件已发送，请到邮箱点击确认链接后再登录；登录后将进入角色选择页面。",
    };
}

export async function resendConfirmation(ctx: PublicContext) {
    const body = await ctx.body<{ email?: unknown }>();
    const email = text(body.email, "email", { max: 254 }).toLowerCase();
    if (!EMAIL.test(email) || email.endsWith("@app.zentrix")) throw errors.invalid("email is invalid");
    const ip = requestIp(ctx.request);
    const admin = serviceClient();
    const { data: allowed, error: limitError } = await admin.rpc("server_consume_registration_attempt", {
        p_ip: `resend:${ip}`,
        p_limit: 5,
        p_window_seconds: 3600,
    });
    if (limitError) throw mapDbError(limitError);
    if (allowed !== true) throw errors.rateLimited("发送过于频繁，请稍后再试");

    const redirectTo = process.env.ZENTRIX_AUTH_REDIRECT_URL?.trim() || undefined;
    await anonClient().auth.resend({
        type: "signup",
        email,
        options: { ...(redirectTo ? { emailRedirectTo: redirectTo } : {}) },
    });
    return { status: "ok" as const, message: "若该邮箱存在待确认的注册，确认邮件已重新发送；请检查收件箱与垃圾邮件。" };
}

export async function logout(ctx: PublicContext) {
    const principal = await authenticate(ctx.request, { allowPasswordChange: true });
    await revoke(principal.token);
    return noContent();
}

const AVATAR_TYPES: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
};
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

type ProfileUpdateInput = {
    displayNameProvided: boolean;
    displayName?: unknown;
    emailProvided: boolean;
    email?: unknown;
    removeAvatar: boolean;
    avatar: File | null;
};

async function readProfileUpdate(ctx: PublicContext): Promise<ProfileUpdateInput> {
    const contentType = (ctx.request.headers.get("content-type") ?? "").toLowerCase();
    if (contentType.includes("multipart/form-data")) {
        const form = await ctx.request.formData();
        const avatar = form.get("avatar");
        return {
            displayNameProvided: form.has("displayName"),
            displayName: form.get("displayName") ?? undefined,
            emailProvided: form.has("email"),
            email: form.get("email") ?? undefined,
            removeAvatar: form.get("removeAvatar") === "true",
            avatar: avatar instanceof File && avatar.size > 0 ? avatar : null,
        };
    }

    const body = await ctx.body<Record<string, unknown>>();
    return {
        displayNameProvided: Object.prototype.hasOwnProperty.call(body, "displayName"),
        displayName: body.displayName,
        emailProvided: Object.prototype.hasOwnProperty.call(body, "email"),
        email: body.email,
        removeAvatar: body.removeAvatar === true,
        avatar: null,
    };
}

function blobAuthOptions(): { token?: string; storeId?: string } | null {
    const storeId = process.env.BLOB_STORE_ID?.trim();
    const oidcToken = process.env.VERCEL_OIDC_TOKEN?.trim();
    if (storeId && oidcToken) return { storeId };

    const rawToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    const token = rawToken && rawToken !== '""' && rawToken !== "''" ? rawToken : undefined;
    if (token) return { token };
    return null;
}

async function deleteAvatarBlob(url: string) {
    const auth = blobAuthOptions();
    if (!auth) return;
    try {
        await del(url, auth);
    } catch {
        // 旧头像清理失败不应阻止资料更新。
    }
}

async function uploadAvatarBlob(userId: string, file: File) {
    const extension = AVATAR_TYPES[file.type];
    if (!extension) throw errors.invalid("头像仅支持 PNG、JPEG、WebP 或 GIF");
    if (file.size > MAX_AVATAR_BYTES) throw errors.invalid("头像大小不能超过 2 MB");

    const auth = blobAuthOptions();
    if (!auth) {
        throw errors.unavailable("头像存储尚未配置，请联系管理员。");
    }

    try {
        const blob = await put(`avatars/${userId}/${globalThis.crypto.randomUUID()}.${extension}`, file, {
            access: "public",
            addRandomSuffix: false,
            contentType: file.type,
            ...auth,
        });
        return blob.url;
    } catch (error) {
        console.error("[api] avatar upload failed", error);
        const message = error instanceof Error ? error.message.trim() : "";
        if (/OIDC is enabled for this project, but not for the/i.test(message)) {
            throw errors.unavailable(
                "头像上传失败：Vercel Blob OIDC 未在当前环境启用，请在 Vercel 将 Blob Store 连接到该环境，或在本地临时配置 BLOB_READ_WRITE_TOKEN。"
            );
        }
        throw errors.unavailable(message ? `头像上传失败：${message}` : "头像上传失败，请稍后重试。");
    }
}

/**
 * 更新当前用户资料：姓名、邮箱（仅开放账户）、头像。
 * 头像文件走 Vercel Blob，数据库只保存公开 URL。
 */
export async function updateProfile(ctx: PublicContext) {
    const principal = await authenticate(ctx.request, { allowPasswordChange: true });
    const input = await readProfileUpdate(ctx);

    const displayName = input.displayNameProvided
        ? String(input.displayName ?? "").trim()
        : principal.profile.display_name;
    if (displayName.length < 1 || displayName.length > 80) {
        throw errors.invalid("姓名长度需为 1–80 个字符");
    }

    let email = principal.profile.email;
    if (input.emailProvided) {
        if (principal.profile.account_mode !== "open") {
            if (String(input.email ?? "").trim()) {
                throw errors.invalid("统一账户的邮箱不可修改");
            }
        } else {
            const nextEmail = String(input.email ?? "")
                .trim()
                .toLowerCase();
            if (!nextEmail || nextEmail.length > 254 || !EMAIL.test(nextEmail) || nextEmail.endsWith("@app.zentrix")) {
                throw errors.invalid("邮箱格式不正确");
            }
            email = nextEmail;
        }
    }
    const emailChanged = email !== principal.profile.email;

    const oldAvatarUrl = principal.profile.avatar_url;
    let avatarUrl = oldAvatarUrl;
    let uploadedAvatarUrl: string | null = null;
    let avatarChanged = false;

    if (input.avatar) {
        uploadedAvatarUrl = await uploadAvatarBlob(principal.profile.user_id, input.avatar);
        avatarUrl = uploadedAvatarUrl;
        avatarChanged = true;
    } else if (input.removeAvatar) {
        avatarUrl = null;
        avatarChanged = Boolean(oldAvatarUrl);
    }

    const admin = principal.admin();
    if (emailChanged && email) {
        const { data: existingEmail, error: existingEmailError } = await admin
            .from("profiles")
            .select("user_id")
            .ilike("email", email)
            .neq("user_id", principal.profile.user_id)
            .maybeSingle();
        if (existingEmailError) {
            if (uploadedAvatarUrl) await deleteAvatarBlob(uploadedAvatarUrl);
            throw mapDbError(existingEmailError);
        }
        if (existingEmail) {
            if (uploadedAvatarUrl) await deleteAvatarBlob(uploadedAvatarUrl);
            throw errors.conflict("该邮箱已被其他账号使用");
        }

        const { error: authEmailError } = await admin.auth.admin.updateUserById(principal.profile.user_id, {
            email,
            email_confirm: true,
        });
        if (authEmailError) {
            if (uploadedAvatarUrl) await deleteAvatarBlob(uploadedAvatarUrl);
            console.error("[api] profile email update failed", authEmailError);
            if (/already|exists|registered/i.test(authEmailError.message ?? "")) {
                throw errors.conflict("该邮箱已被其他账号使用");
            }
            throw errors.internal("邮箱更新失败，请稍后重试");
        }
    }

    const { error } = await admin
        .from("profiles")
        .update({
            display_name: displayName,
            email,
            contact_email: email,
            avatar_url: avatarUrl,
            updated_at: new Date().toISOString(),
        })
        .eq("user_id", principal.profile.user_id);
    if (error) {
        if (uploadedAvatarUrl) await deleteAvatarBlob(uploadedAvatarUrl);
        if (emailChanged && principal.profile.email) {
            await admin.auth.admin
                .updateUserById(principal.profile.user_id, {
                    email: principal.profile.email,
                    email_confirm: true,
                })
                .catch(() => undefined);
        }
        throw mapDbError(error);
    }

    if (avatarChanged && oldAvatarUrl && oldAvatarUrl !== avatarUrl) {
        await deleteAvatarBlob(oldAvatarUrl);
    }

    const fields: string[] = [];
    if (displayName !== principal.profile.display_name) fields.push("display_name");
    if (emailChanged) fields.push("email");
    if (avatarChanged) fields.push("avatar_url");

    const { error: auditError } = await admin.from("audit_events").insert({
        actor_id: principal.profile.user_id,
        action: "profile_updated",
        object_type: "profile",
        object_id: principal.profile.user_id,
        result: "success",
        details: { fields },
    });
    if (auditError) throw mapDbError(auditError);

    return {
        profile: {
            ...principal.profile,
            display_name: displayName,
            email,
            contact_email: email,
            avatar_url: avatarUrl,
        },
    };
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
    const body = await ctx.body<{ password?: unknown; currentPassword?: unknown }>();
    const password = rawText(body.password, "password", { max: 256 });
    const currentPassword = optionalText(body.currentPassword, "currentPassword", { max: 256 });
    if (password.length < 8) throw errors.invalid("password must be at least 8 characters");

    const result = await updateUserPassword(principal.token, { password, currentPassword });
    if (!result.ok) throw errors.invalid(PASSWORD_ERROR_COPY[result.errorCode ?? ""] ?? result.message);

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
