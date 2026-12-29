declare const process: { env: Record<string, string | undefined> };

import { ApiClientError, createApiClient } from "./client";
import type { ApiClient } from "./client";
import { workspacePath } from "@zentrix/package-api_client/workspace-path";
import type { AppKey, Profile, Session } from "./types";

/** 会话 cookie 名；主站与四个子站共用。 */
export const SESSION_COOKIE = "zentrix.session";

export interface SessionStore {
    read(): Promise<Session | null>;
    write(session: Session): Promise<void>;
    clear(): Promise<void>;
}

export interface ServerApiOptions {
    baseUrl: string;
    store: SessionStore;
    fetchImpl?: typeof fetch;
}

export interface ServerApi {
    api: ApiClient;
    store: SessionStore;
    login(app: AppKey, username: string, password: string): Promise<Profile>;
    logout(): Promise<void>;
    clear(): Promise<void>;
    /** 当前登录用户；未登录或会话失效返回 null（不抛异常）。 */
    profile(): Promise<Profile | null>;
    /** 当前会话；必要时刷新。 */
    session(): Promise<Session | null>;
}

/**
 * 服务端 API 客户端：把 access token 放在 httpOnly cookie 里，过期自动刷新。
 *
 * 注意：Server Component 渲染期间无法写 cookie，`store.write` 的失败会被吞掉，
 * 此时刷新后的 token 只在本请求内生效，下一个请求会再刷新一次。
 */
export function createServerApi({ baseUrl, store, fetchImpl }: ServerApiOptions): ServerApi {
    let inflight: Promise<Session | null> | null = null;

    function refresh(current: Session | null): Promise<Session | null> {
        if (!current?.refreshToken) return Promise.resolve(null);
        if (inflight) return inflight;
        inflight = (async () => {
            try {
                const client = createApiClient({ baseUrl, fetchImpl, getToken: () => null });
                const { session } = await client.auth.refresh(current.refreshToken);
                await store.write(session).catch(() => undefined);
                return session;
            } catch {
                await store.clear().catch(() => undefined);
                return null;
            } finally {
                inflight = null;
            }
        })();
        return inflight;
    }

    const api = createApiClient({
        baseUrl,
        fetchImpl,
        getToken: async () => {
            const current = await store.read();
            if (!current) return null;
            if (current.expiresAt - 30_000 <= Date.now()) return (await refresh(current))?.accessToken ?? null;
            return current.accessToken;
        },
        onUnauthorized: async () => (await refresh(await store.read()))?.accessToken ?? null,
    });

    return {
        api,
        store,
        async login(app: AppKey, username: string, password: string) {
            const result = await api.auth.login({ app, username, password });
            await store.write(result.session);
            return result.profile;
        },
        async logout() {
            try {
                await api.auth.logout();
            } catch (error) {
                if (!(error instanceof ApiClientError)) throw error;
            } finally {
                await store.clear();
            }
        },
        async clear() {
            await store.clear();
        },
        async profile() {
            try {
                const { profile } = await api.auth.me();
                return profile;
            } catch (error) {
                if (error instanceof ApiClientError && (error.status === 401 || error.code === "unauthorized")) return null;
                throw error;
            }
        },
        async session() {
            const current = await store.read();
            if (!current) return null;
            if (current.expiresAt - 30_000 <= Date.now()) return refresh(current);
            return current;
        },
    };
}

/** 主站（统一认证入口）基础地址；子站用它在未登录时跳转。 */
export function siteBaseUrl(): string {
    const raw = process.env.ZENTRIX_SITE_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
    return raw.replace(/\/+$/, "");
}

/** 主站统一登录地址；portal 对应四端，status 用于提示错误。 */
export function siteLoginUrl(portal?: AppKey, status?: string): string {
    const params = new URLSearchParams();
    if (portal) params.set("portal", portal);
    if (status) params.set("status", status);
    const query = params.toString();
    return `${siteBaseUrl()}/auth/login${query ? `?${query}` : ""}`;
}

/** 子站注册统一在主站；学员注册可带注册 Key。 */
export function siteRegisterUrl(portal: AppKey, registrationKey?: string, mode?: "unified" | "open"): string {
    const params = new URLSearchParams({ portal });
    if (registrationKey) params.set("key", registrationKey);
    if (mode) params.set("mode", mode);
    return `${siteBaseUrl()}/auth/register?${params.toString()}`;
}

/** 子站修改密码统一在主站。 */
export function siteChangePasswordUrl(portal: AppKey): string {
    return `${siteBaseUrl()}/auth/change-password?portal=${encodeURIComponent(portal)}`;
}

/** 子站个人中心统一在主站；保留来源端和工作区，便于返回。 */
export function siteProfileUrl(portal?: AppKey, workspace?: string): string {
    const params = new URLSearchParams();
    if (portal) params.set("portal", portal);
    return `${siteBaseUrl()}${workspacePath("/profile", workspace)}${params.size ? `?${params}` : ""}`;
}
