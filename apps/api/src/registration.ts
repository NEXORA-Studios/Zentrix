import { errors, rawText, text } from "./http";

export interface NormalizedRegistration {
    mode: "unified" | "open";
    username: string;
    displayName: string;
    password: string;
    email: string | null;
    registrationKey: string | null;
    role: "teacher" | "student";
}

const USERNAME = /^[a-z0-9._-]{3,40}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGISTRATION_KEY = /^[A-Z0-9]{6,16}$/;

export function normalizeRegistrationBody(body: Record<string, unknown>): NormalizedRegistration {
    const username = text(body.username, "username", { max: 40 }).toLowerCase();
    if (!USERNAME.test(username))
        throw errors.invalid("username must be 3-40 lowercase letters, digits, dot, underscore or dash");

    const displayName = text(body.displayName, "displayName", { max: 80 });
    const password = rawText(body.password, "password", { max: 256 });
    if (password.length < 8) throw errors.invalid("password must be at least 8 characters");

    if (body.mode !== "unified" && body.mode !== "open") throw errors.invalid("mode must be unified or open");
    const mode = body.mode;

    if (mode === "unified") {
        if (body.email !== undefined && body.email !== null && String(body.email).trim() !== "") {
            throw errors.invalid("unified accounts do not use an email");
        }
        const registrationKey = text(body.registrationKey, "registrationKey", { max: 16 }).toUpperCase();
        if (!REGISTRATION_KEY.test(registrationKey)) throw errors.invalid("registrationKey is invalid");
        return {
            mode,
            username,
            displayName,
            password,
            email: null,
            registrationKey,
            role: "student",
        };
    }

    if (body.registrationKey !== undefined && body.registrationKey !== null && String(body.registrationKey).trim() !== "") {
        throw errors.invalid("open accounts cannot use a registration key");
    }
    const email = text(body.email, "email", { max: 254 }).toLowerCase();
    if (!EMAIL.test(email)) throw errors.invalid("email is invalid");
    if (email.endsWith("@app.zentrix")) throw errors.invalid("email domain is reserved for built-in accounts");
    return {
        mode,
        username,
        displayName,
        password,
        email,
        registrationKey: null,
        role: "teacher",
    };
}

/** 取客户端 IP 作为注册限流键；代理头缺失时回落 unknown（共享桶）。 */
export function requestIp(request: Request): string {
    const forwarded = request.headers.get("x-forwarded-for");
    const first = forwarded?.split(",")[0]?.trim();
    if (first) return first.slice(0, 100);
    const realIp = request.headers.get("x-real-ip")?.trim();
    return (realIp || "unknown").slice(0, 100);
}
