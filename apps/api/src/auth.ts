import type { Profile, Role } from "@zentrix/package-api_client/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { errors } from "./http";
import { serviceClient, userClient } from "./supabase";

export interface Principal {
    profile: Profile;
    /** 原始 access token，用于需要直接透传给 PostgREST 的场景。 */
    token: string;
    /** 用户身份客户端：RLS 生效。 */
    supabase: SupabaseClient;
    /** service_role 客户端，首次调用时才创建。 */
    admin(): SupabaseClient;
}

function bearerToken(request: Request): string | null {
    const header = request.headers.get("authorization");
    if (!header) return null;
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    return match?.[1]?.trim() || null;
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

export interface AuthenticateOptions {
    /** 允许 must_change_password 为真的账号访问（仅改密/自助查询接口）。 */
    allowPasswordChange?: boolean;
}

export async function authenticate(request: Request, options: AuthenticateOptions = {}): Promise<Principal> {
    const token = bearerToken(request);
    if (!token) throw errors.unauthorized("Missing bearer token");

    const supabase = userClient(token);
    const { data, error } = await supabase.rpc("get_my_profile");
    if (error) throw errors.unauthorized("Invalid or expired session");

    const row = (Array.isArray(data) ? data[0] : data) as ProfileRow | null;
    if (!row || typeof row.user_id !== "string") throw errors.unauthorized("Profile not found");
    if (row.status !== "active") throw errors.forbidden("Account is disabled");
    if (row.must_change_password && !options.allowPasswordChange) throw errors.passwordChangeRequired();

    let adminClient: SupabaseClient | null = null;
    const primaryRole = row.role as Role;
    const roles = Array.isArray(row.roles) ? (row.roles as Role[]) : [primaryRole];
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

    return {
        profile,
        token,
        supabase,
        admin: () => {
            adminClient ??= serviceClient();
            return adminClient;
        },
    };
}

export async function authenticateRole(request: Request, role: Role, options: AuthenticateOptions = {}): Promise<Principal> {
    const principal = await authenticate(request, options);
    const roles = principal.profile.roles?.length ? principal.profile.roles : [principal.profile.role];
    if (!roles.includes(role)) throw errors.wrongRole();
    return principal;
}
