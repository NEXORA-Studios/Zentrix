import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readSupabaseConfig } from "./env";

const config = () => {
    const value = readSupabaseConfig();
    if (!value.url || !value.publishableKey) throw new Error("Supabase is not configured");
    return { url: value.url, publishableKey: value.publishableKey };
};

/** 匿名客户端：只用于登录 / 刷新 token。 */
export function anonClient(): SupabaseClient {
    const { url, publishableKey } = config();
    return createClient(url, publishableKey, {
        auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    });
}

/** 用户身份客户端：带 Bearer JWT，Postgres 侧走 RLS。 */
export function userClient(accessToken: string): SupabaseClient {
    const { url, publishableKey } = config();
    return createClient(url, publishableKey, {
        auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
}

/**
 * 修改当前用户密码。
 *
 * `userClient` 只设置 Authorization 头，没有 Supabase Auth 本地 session，
 * 因此 `auth.updateUser` 会直接报 “Auth session missing!”。这里改用 Auth REST，
 * 让 Supabase 自己校验 access token、当前密码和密码策略，并保留原始错误信息。
 */
export async function updateUserPassword(
    accessToken: string,
    input: { password: string; currentPassword?: string }
): Promise<{ ok: true } | { ok: false; errorCode?: string; message: string }> {
    const { url, publishableKey } = config();
    let response: Response;
    try {
        response = await fetch(`${url}/auth/v1/user`, {
            method: "PUT",
            headers: {
                apikey: publishableKey,
                authorization: `Bearer ${accessToken}`,
                "content-type": "application/json",
            },
            body: JSON.stringify({
                password: input.password,
                ...(input.currentPassword ? { current_password: input.currentPassword } : {}),
            }),
            cache: "no-store",
        });
    } catch {
        return { ok: false, message: "Password cannot be changed" };
    }

    const payload = (await response.json().catch(() => null)) as {
        error_code?: unknown;
        msg?: unknown;
        message?: unknown;
        error_description?: unknown;
    } | null;
    if (response.ok) return { ok: true };

    const errorCode = typeof payload?.error_code === "string" ? payload.error_code : undefined;
    const message =
        [payload?.msg, payload?.message, payload?.error_description].find(
            (value): value is string => typeof value === "string" && value.trim().length > 0
        ) ?? "Password cannot be changed";
    return { ok: false, errorCode, message };
}

/** service_role 客户端：仅限特权操作（入队、提交、账号管理、审计）。 */
export function serviceClient(): SupabaseClient {
    const value = readSupabaseConfig();
    if (!value.url || !value.serviceRoleKey) throw new Error("Supabase service credentials are not configured");
    return createClient(value.url, value.serviceRoleKey, {
        auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    });
}
