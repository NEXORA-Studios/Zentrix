import "server-only";

import { createCookieSessionStore, createServerApi } from "@zentrix/package-api_client/server";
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

/**
 * 每个请求创建一个 API 会话客户端：token 存在 httpOnly cookie 里，过期自动刷新。
 *
 * Server Component 渲染期间无法写 cookie，写入失败会被忽略（刷新后的 token 仅本次请求有效）。
 */
export function createRequestApi(workspace?: string) {
    return createServerApi({
        baseUrl: BASE_URL,
        fetchImpl: workspace ? studentFetch(BASE_URL, workspace) : undefined,
        store: createCookieSessionStore(cookies, COOKIE_OPTIONS),
    });
}

export type RequestApi = ReturnType<typeof createRequestApi>;
