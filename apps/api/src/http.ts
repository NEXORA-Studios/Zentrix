import type { ErrorCode } from "@zentrix/package-api_client/types";

/** 受控的业务错误；router 会把它翻译成 { error: { code, message } }。 */
export class ApiError extends Error {
    readonly status: number;
    readonly code: ErrorCode;

    constructor(code: ErrorCode, status: number, message?: string) {
        super(message ?? code);
        this.name = "ApiError";
        this.status = status;
        this.code = code;
    }
}

export const errors = {
    invalid: (message = "Invalid request") => new ApiError("invalid_request", 400, message),
    invalidCredentials: (message = "Invalid username or password") => new ApiError("invalid_credentials", 401, message),
    unauthorized: (message = "Authentication required") => new ApiError("unauthorized", 401, message),
    forbidden: (message = "Not allowed") => new ApiError("forbidden", 403, message),
    wrongRole: (message = "This account belongs to another app") => new ApiError("wrong_role", 403, message),
    passwordChangeRequired: () => new ApiError("password_change_required", 403, "The account must change its password first"),
    notFound: (message = "Not found") => new ApiError("not_found", 404, message),
    conflict: (message = "Conflict") => new ApiError("conflict", 409, message),
    pending: (message = "A previous request is still running") => new ApiError("pending", 409, message),
    unavailable: (message = "Service unavailable") => new ApiError("unavailable", 409, message),
    rateLimited: (message = "Too many attempts, please try again later") => new ApiError("rate_limited", 429, message),
    internal: (message = "Unexpected error") => new ApiError("internal", 500, message),
};

const MAX_BODY_BYTES = 12 * 1024 * 1024;

export function json(data: unknown, status = 200): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
}

export function noContent(): Response {
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}

export async function readBody<T>(request: Request): Promise<T> {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) throw errors.invalid("Request body too large");
    if (!raw) throw errors.invalid("Request body is required");
    try {
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw errors.invalid("Body must be an object");
        return parsed as T;
    } catch (error) {
        if (error instanceof ApiError) throw error;
        throw errors.invalid("Body must be valid JSON");
    }
}

/* ------------------------------------------------------------- 校验工具 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuidPattern = UUID;
export const slugPattern = /^[a-z0-9-]{2,100}$/;

export function uuid(value: unknown, field: string): string {
    if (typeof value !== "string" || !UUID.test(value)) throw errors.invalid(`${field} must be a uuid`);
    return value;
}

export function optionalUuid(value: unknown, field: string): string | null {
    if (value === null || value === undefined || value === "") return null;
    return uuid(value, field);
}

export function text(value: unknown, field: string, { min = 1, max = 4096 }: { min?: number; max?: number } = {}): string {
    if (typeof value !== "string") throw errors.invalid(`${field} must be a string`);
    const trimmed = value.trim();
    if (trimmed.length < min || trimmed.length > max) throw errors.invalid(`${field} has an invalid length`);
    return trimmed;
}

export function rawText(value: unknown, field: string, { max = 4096 }: { max?: number } = {}): string {
    if (typeof value !== "string") throw errors.invalid(`${field} must be a string`);
    if (value.length > max) throw errors.invalid(`${field} is too long`);
    return value;
}

export function optionalText(value: unknown, field: string, options: { max?: number } = {}): string {
    if (value === null || value === undefined) return "";
    return rawText(value, field, options);
}

export function bool(value: unknown, field: string): boolean {
    if (typeof value !== "boolean") throw errors.invalid(`${field} must be a boolean`);
    return value;
}

export function num(
    value: unknown,
    field: string,
    { min = -Infinity, max = Infinity, integer = false }: { min?: number; max?: number; integer?: boolean } = {}
): number {
    if (typeof value !== "number" || !Number.isFinite(value)) throw errors.invalid(`${field} must be a number`);
    if (integer && !Number.isSafeInteger(value)) throw errors.invalid(`${field} must be an integer`);
    if (value < min || value > max) throw errors.invalid(`${field} is out of range`);
    return value;
}

export function optionalNum(value: unknown, field: string, options: { min?: number; max?: number } = {}): number | null {
    if (value === null || value === undefined) return null;
    return num(value, field, options);
}

export function record(value: unknown, field: string): Record<string, unknown> {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw errors.invalid(`${field} must be an object`);
    return value as Record<string, unknown>;
}

export function list(value: unknown, field: string, { min = 0, max = 200 } = {}): unknown[] {
    if (!Array.isArray(value)) throw errors.invalid(`${field} must be an array`);
    if (value.length < min || value.length > max) throw errors.invalid(`${field} has an invalid length`);
    return value;
}

export function isoOrNull(value: unknown, field: string): string | null {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value !== "string") throw errors.invalid(`${field} must be an ISO timestamp`);
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw errors.invalid(`${field} must be an ISO timestamp`);
    return date.toISOString();
}

export function asRow<T>(value: unknown): T | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return value as T;
}

export function asRows<T>(value: unknown): T[] {
    return Array.isArray(value) ? (value as T[]) : [];
}

export function one<T>(relation: T | T[] | null | undefined): T | null {
    if (Array.isArray(relation)) return relation[0] ?? null;
    return relation ?? null;
}

/* ------------------------------------------------------- PostgREST 错误 */

interface PostgrestLikeError {
    code?: string;
    message?: string;
}

/**
 * 数据库错误码 → HTTP 语义。与 docs/dev/system-api/README.md 的错误码约定一致。
 */
export function mapDbError(error: unknown): ApiError {
    const code = (error as PostgrestLikeError | null)?.code ?? "";
    const message = (error as PostgrestLikeError | null)?.message ?? "";
    switch (code) {
        case "42501":
            return errors.forbidden(message || "Insufficient privileges");
        case "28000":
            return errors.unauthorized(message || "Not authenticated");
        case "22023":
        case "22P02":
        case "23503":
            return errors.invalid(message || "Invalid input");
        case "23505":
            return errors.conflict(message || "Duplicate entry");
        case "P0002":
            return errors.notFound(message || "Not found");
        case "55000":
            return errors.unavailable(message || "Precondition not met");
        default:
            return errors.internal(message || "Database error");
    }
}
