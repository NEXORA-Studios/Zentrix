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

/** service_role 客户端：仅限特权操作（入队、提交、账号管理、审计）。 */
export function serviceClient(): SupabaseClient {
    const value = readSupabaseConfig();
    if (!value.url || !value.serviceRoleKey) throw new Error("Supabase service credentials are not configured");
    return createClient(value.url, value.serviceRoleKey, {
        auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    });
}
