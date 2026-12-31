import "server-only";

import { createCookieSessionStore, createServerApi } from "@zentrix/package-api_client/server";
import { cookies } from "next/headers";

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

/** 主站统一认证会话：与四个子站共用 zentrix.session cookie。 */
export function createRequestApi() {
    return createServerApi({
        baseUrl: BASE_URL,
        store: createCookieSessionStore(cookies, COOKIE_OPTIONS),
    });
}

export type RequestApi = ReturnType<typeof createRequestApi>;
