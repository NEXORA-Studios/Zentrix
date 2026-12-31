import { workspaceIdFromSegment } from "@zentrix/package-api_client/workspace-path";
import type { Role } from "@zentrix/package-api_client/types";
import { authenticate, authenticateRole, type Principal } from "./auth";
import { ApiError, json, mapDbError, readBody } from "./http";
import { routes } from "./routes";

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface PublicContext {
    request: Request;
    url: URL;
    params: Record<string, string>;
    workspace?: string;
    body<T>(): Promise<T>;
}

export interface AuthedContext extends PublicContext {
    principal: Principal;
}

export type HandlerResult = unknown | Response;

export type Route =
    | { kind: "public"; method: Method; path: string; handler: (ctx: PublicContext) => Promise<HandlerResult> }
    | {
          kind: "user";
          method: Method;
          path: string;
          role: Role;
          allowPasswordChange?: boolean;
          handler: (ctx: AuthedContext) => Promise<HandlerResult>;
      };

function match(pattern: string, segments: string[]): Record<string, string> | null {
    const parts = pattern.split("/").filter(Boolean);
    if (parts.length !== segments.length) return null;
    const params: Record<string, string> = {};
    for (let index = 0; index < parts.length; index += 1) {
        const part = parts[index] as string;
        const segment = segments[index] as string;
        if (part.startsWith(":")) {
            if (!segment) return null;
            params[part.slice(1)] = decodeURIComponent(segment);
        } else if (part !== segment) {
            return null;
        }
    }
    return params;
}

function isPostgrestError(error: unknown): boolean {
    if (!error || typeof error !== "object" || error instanceof ApiError) return false;
    const candidate = error as { code?: unknown; details?: unknown };
    return typeof candidate.code === "string" && "details" in candidate;
}

function errorResponse(error: unknown, request: Request): Response {
    if (error instanceof ApiError) {
        return json({ error: { code: error.code, message: error.message } }, error.status);
    }
    if (isPostgrestError(error)) {
        const mapped = mapDbError(error);
        if (mapped.status >= 500) console.error("[api] database error", new URL(request.url).pathname, error);
        return json({ error: { code: mapped.code, message: mapped.message } }, mapped.status);
    }
    console.error("[api] unhandled error", new URL(request.url).pathname, error);
    return json({ error: { code: "internal", message: "Unexpected error" } }, 500);
}

export async function dispatch(request: Request, segments: string[], workspace?: string): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method.toUpperCase() as Method;
    // catch-all 的 [...path] 不含文件夹名 ""v1""，这里补回完整路径做匹配。
    const fullSegments = ["v1", ...segments];

    let pathMatched = false;
    for (const route of routes) {
        const params = match(route.path, fullSegments);
        if (!params) continue;
        pathMatched = true;
        if (route.method !== method) continue;

        const base: PublicContext = {
            request,
            url,
            params,
            ...(workspace === undefined ? {} : { workspace }),
            body: <T>() => readBody<T>(request),
        };

        try {
            let result: HandlerResult;
            if (route.kind === "public") {
                result = await route.handler(base);
            } else {
                const principal = await authenticateRole(request, route.role, {
                    allowPasswordChange: route.allowPasswordChange,
                });
                result = await route.handler({ ...base, principal });
            }
            if (result instanceof Response) return result;
            if (result === undefined) return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
            return json(result);
        } catch (error) {
            return errorResponse(error, request);
        }
    }

    if (pathMatched) {
        return json({ error: { code: "invalid_request", message: `Method ${method} not allowed` } }, 405);
    }
    return json({ error: { code: "not_found", message: "Unknown endpoint" } }, 404);
}

export async function dispatchWorkspace(request: Request, segment: string, path: string[]): Promise<Response> {
    const workspace = workspaceIdFromSegment(segment);
    const area = path[0];
    const query = new URL(request.url).searchParams;
    const supportedArea =
        (area === "admin" && workspace === "console") ||
        (["teacher", "student", "organization"].includes(area ?? "") &&
            workspace !== "console" &&
            (area !== "organization" || (workspace !== "personal" && !query.has("organizationId"))));
    if (!workspace || workspace === "platform" || !supportedArea || query.has("workspace")) {
        return json({ error: { code: "invalid_request", message: "Invalid workspace path" } }, 400);
    }
    return dispatch(request, path, workspace);
}

export { authenticate, authenticateRole };
