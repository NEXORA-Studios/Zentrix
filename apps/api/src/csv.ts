import { parse } from "csv-parse/sync";
import type { AccountMode, CsvImportResult, CsvPreviewResult } from "@zentrix/package-api_client/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { errors, uuidPattern } from "./http";
import { generateTemporaryPassword } from "./passwords";

export type ImportRow = CsvPreviewResult["rows"][number];

const USERNAME = /^[a-z0-9._-]{3,40}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_ROWS = 200;

export function normalizeCsv(text: string): ImportRow[] {
    if (!text) throw errors.invalid("CSV content is required");
    if (new TextEncoder().encode(text).byteLength > 2 * 1024 * 1024) throw errors.invalid("CSV is too large");

    let records: Record<string, string>[];
    try {
        records = parse(text, {
            bom: true,
            columns: true,
            skip_empty_lines: true,
            trim: true,
            max_record_size: 8192,
        }) as Record<string, string>[];
    } catch {
        throw errors.invalid("CSV is not valid");
    }
    if (records.length === 0 || records.length > MAX_ROWS) throw errors.invalid("CSV must contain 1-200 rows");

    const seenUsernames = new Set<string>();
    const seenEmails = new Set<string>();
    return records.map((record, index) => {
        const rawMode = String(record.account_mode ?? record.mode ?? "")
            .trim()
            .toLowerCase();
        const mode: AccountMode = rawMode === "open" ? "open" : "unified";
        const username = String(record.username ?? "")
            .trim()
            .toLowerCase();
        const displayName = String(record.display_name ?? "").trim();
        const email =
            String(record.email ?? "")
                .trim()
                .toLowerCase() || null;
        const role = String(record.role ?? "")
            .trim()
            .toLowerCase();
        const organizationId = String(record.organization_id ?? "").trim() || null;
        let error: string | null = null;
        if (rawMode !== "" && rawMode !== "unified" && rawMode !== "open") error = "mode";
        else if (!USERNAME.test(username)) error = "username";
        else if (!displayName || displayName.length > 80) error = "displayName";
        else if (role !== "student" && role !== "teacher" && role !== "admin") error = "role";
        else if (organizationId && !uuidPattern.test(organizationId)) error = "organization";
        else if (role === "admin" && !organizationId) error = "organization";
        else if (mode === "open" && (!email || !EMAIL.test(email) || email.endsWith("@app.zentrix"))) error = "email";
        else if (mode === "unified" && email) error = "email";
        else if (seenUsernames.has(username)) error = "duplicate";
        else if (mode === "open" && email && seenEmails.has(email)) error = "duplicateEmail";
        seenUsernames.add(username);
        if (mode === "open" && email) seenEmails.add(email);
        return { rowNumber: index + 2, mode, username, displayName, email, role, organizationId, error };
    });
}

/** 用 service_role 查重（profiles 对 authenticated 只授予了有限列）。 */
export async function markExisting(admin: SupabaseClient, rows: ImportRow[]): Promise<ImportRow[]> {
    const usernames = rows.filter((row) => !row.error).map((row) => row.username);
    if (!usernames.length) return rows;

    const emails = rows.filter((row) => !row.error && row.mode === "open" && row.email).map((row) => row.email as string);

    const [usernameResult, emailResult] = await Promise.all([
        admin.from("profiles").select("username").in("username", usernames),
        emails.length
            ? admin.from("profiles").select("email").in("email", emails)
            : Promise.resolve({ data: [] as { email: string | null }[], error: null }),
    ]);
    if (usernameResult.error) throw errors.internal("Cannot verify usernames");
    if (emailResult.error) throw errors.internal("Cannot verify emails");
    const existingUsernames = new Set(((usernameResult.data ?? []) as { username: string }[]).map((item) => item.username));
    const existingEmails = new Set(
        ((emailResult.data ?? []) as { email: string | null }[])
            .map((item) => item.email?.toLowerCase())
            .filter((email): email is string => Boolean(email))
    );
    return rows.map((row) => {
        if (row.error) return row;
        if (existingUsernames.has(row.username)) return { ...row, error: "exists" };
        if (row.mode === "open" && row.email && existingEmails.has(row.email.toLowerCase())) {
            return { ...row, error: "emailExists" };
        }
        return row;
    });
}

/** 校验 CSV 中引用的组织存在，并保留原始 organization_id 供创建流程使用。 */
export async function markOrganizations(admin: SupabaseClient, rows: ImportRow[]): Promise<ImportRow[]> {
    const ids = [...new Set(rows.filter((row) => !row.error && row.organizationId).map((row) => row.organizationId!))];
    if (!ids.length) return rows;

    const { data, error } = await admin.from("organizations").select("id").in("id", ids);
    if (error) throw errors.internal("Cannot verify organizations");
    const existing = new Set(((data ?? []) as { id: string }[]).map((item) => item.id));
    return rows.map((row) =>
        row.error || !row.organizationId || existing.has(row.organizationId) ? row : { ...row, error: "organization" }
    );
}

export type AccountCredential = {
    userId: string;
    mode: AccountMode;
    username: string;
    displayName: string;
    email: string | null;
    role: string;
    organizationId: string | null;
    password: string;
};

export type CreateAccountOutcome =
    { ok: true; credential: AccountCredential } | { ok: false; stage: "auth" | "profile"; error: unknown };

/** 建 auth 用户 + admin_create_profile；profile 失败时回滚 auth 用户。 */
export async function createAccount({
    mode = "unified",
    username,
    displayName,
    email,
    role,
    organizationId,
    admin,
    supabase,
}: {
    mode?: AccountMode;
    username: string;
    displayName: string;
    email?: string | null;
    role: string;
    organizationId?: string | null;
    admin: SupabaseClient;
    supabase: SupabaseClient;
}): Promise<CreateAccountOutcome> {
    const accountMode: AccountMode = mode === "open" ? "open" : "unified";
    const loginEmail = accountMode === "open" ? (email ?? "").trim().toLowerCase() : `${username}@app.zentrix`;
    const password = generateTemporaryPassword();
    const { data, error } = await admin.auth.admin.createUser({
        email: loginEmail,
        password,
        email_confirm: true,
        user_metadata: { username, display_name: displayName },
    });
    if (error || !data.user) return { ok: false, stage: "auth", error };

    const { error: profileError } = await supabase.rpc("admin_create_profile", {
        p_user_id: data.user.id,
        p_username: username,
        p_display_name: displayName,
        p_role: role,
        p_organization_id: organizationId ?? null,
        p_email: accountMode === "open" ? loginEmail : null,
    });
    if (profileError) {
        await admin.auth.admin.deleteUser(data.user.id);
        return { ok: false, stage: "profile", error: profileError };
    }

    return {
        ok: true,
        credential: {
            userId: data.user.id,
            mode: accountMode,
            username,
            displayName,
            email: accountMode === "open" ? loginEmail : null,
            role,
            organizationId: organizationId ?? null,
            password,
        },
    };
}

export async function importAccounts({
    rows,
    admin,
    supabase,
}: {
    rows: ImportRow[];
    admin: SupabaseClient;
    supabase: SupabaseClient;
}): Promise<CsvImportResult> {
    if (rows.some((row) => row.error)) return { imported: 0, credentials: [], rows, error: "has-errors" };

    const credentials: CsvImportResult["credentials"] = [];
    for (const row of rows) {
        const outcome = await createAccount({
            mode: row.mode,
            username: row.username,
            displayName: row.displayName,
            email: row.email,
            role: row.role,
            organizationId: row.organizationId,
            admin,
            supabase,
        });
        if (!outcome.ok) {
            return {
                imported: credentials.length,
                credentials,
                rows: rows.map((item) => (item.username === row.username ? { ...item, error: "create" } : item)),
                error: "partial-import",
            };
        }

        credentials.push({
            mode: outcome.credential.mode,
            username: outcome.credential.username,
            displayName: outcome.credential.displayName,
            email: outcome.credential.email,
            role: outcome.credential.role,
            organizationId: outcome.credential.organizationId,
            password: outcome.credential.password,
        });
    }

    return { imported: credentials.length, credentials };
}
