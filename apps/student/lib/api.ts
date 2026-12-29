import "server-only";

import { createServerApi, SESSION_COOKIE } from "@zentrix/package-api_client/server";
import type { Session } from "@zentrix/package-api_client/types";
import { cookies } from "next/headers";
import { studentFetch } from "./workspace";

const BASE_URL = process.env.ZENTRIX_API_URL ?? "http://127.0.0.1:8400";

const COOKIE_DOMAIN = process.env.ZENTRIX_COOKIE_DOMAIN?.trim() || undefined;
const COOKIE_OPTIONS = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    ...(COOKIE_DOMAIN ? { domain: COOKIE_DOMAIN } : {}),
};

function isSession(value: unknown): value is Session {
    if (!value || typeof value !== "object") return false;
    const candidate = value as Partial<Session>;
    return (
        typeof candidate.accessToken === "string" &&
        typeof candidate.refreshToken === "string" &&
        typeof candidate.expiresAt === "number"
    );
}

/**
 * 每个请求创建一个 API 会话客户端：token 存在 httpOnly cookie 里，过期自动刷新。
 *
 * Server Component 渲染期间无法写 cookie，写入失败会被忽略（刷新后的 token 仅本次请求有效）。
 */
export function createRequestApi(workspace?: string) {
    return createServerApi({
        baseUrl: BASE_URL,
        fetchImpl: workspace ? studentFetch(BASE_URL, workspace) : undefined,
        store: {
            async read() {
                const raw = (await cookies()).get(SESSION_COOKIE)?.value;
                if (!raw) return null;
                try {
                    const parsed: unknown = JSON.parse(raw);
                    return isSession(parsed) ? parsed : null;
                } catch {
                    return null;
                }
            },
            async write(session) {
                try {
                    (await cookies()).set(SESSION_COOKIE, JSON.stringify(session), COOKIE_OPTIONS);
                } catch {
                    // Server Component 不能写 cookie；下一个请求会再刷新一次。
                }
            },
            async clear() {
                try {
                    (await cookies()).set(SESSION_COOKIE, "", { ...COOKIE_OPTIONS, maxAge: 0 });
                } catch {
                    // 同上。
                }
            },
        },
    });
}

export type RequestApi = ReturnType<typeof createRequestApi>;
