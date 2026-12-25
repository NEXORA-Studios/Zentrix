import { parse } from "csv-parse/sync";
import type { CsvImportResult, CsvPreviewResult } from "@zentrix/package-api_client/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { errors } from "./http";
import { generateTemporaryPassword } from "./passwords";

export type ImportRow = CsvPreviewResult["rows"][number];

const USERNAME = /^[a-z0-9._-]{3,40}$/;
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

    const seen = new Set<string>();
    return records.map((record, index) => {
        const username = String(record.username ?? "")
            .trim()
            .toLowerCase();
        const displayName = String(record.display_name ?? "").trim();
        const role = String(record.role ?? "")
            .trim()
            .toLowerCase();
        let error: string | null = null;
        if (!USERNAME.test(username)) error = "username";
        else if (!displayName || displayName.length > 80) error = "displayName";
        else if (role !== "student" && role !== "teacher") error = "role";
        else if (seen.has(username)) error = "duplicate";
        seen.add(username);
        return { rowNumber: index + 2, username, displayName, role, error };
    });
}

/** 用 service_role 查重（profiles 对 authenticated 只授予了有限列）。 */
export async function markExisting(admin: SupabaseClient, rows: ImportRow[]): Promise<ImportRow[]> {
    const usernames = rows.filter((row) => !row.error).map((row) => row.username);
    if (!usernames.length) return rows;

    const { data, error } = await admin.from("profiles").select("username").in("username", usernames);
    if (error) throw errors.internal("Cannot verify usernames");
    const existing = new Set(((data ?? []) as { username: string }[]).map((item) => item.username));
    return rows.map((row) => (row.error || !existing.has(row.username) ? row : { ...row, error: "exists" }));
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
        const temporaryPassword = generateTemporaryPassword();
        const { data, error } = await admin.auth.admin.createUser({
            email: `${row.username}@app.zentrix`,
            password: temporaryPassword,
            email_confirm: true,
        });
        if (error || !data.user) {
            return {
                imported: credentials.length,
                credentials,
                rows: rows.map((item) => (item.username === row.username ? { ...item, error: "create" } : item)),
                error: "partial-import",
            };
        }

        const { error: profileError } = await supabase.rpc("admin_create_profile", {
            p_user_id: data.user.id,
            p_username: row.username,
            p_display_name: row.displayName,
            p_role: row.role,
        });
        if (profileError) {
            await admin.auth.admin.deleteUser(data.user.id);
            return {
                imported: credentials.length,
                credentials,
                rows: rows.map((item) => (item.username === row.username ? { ...item, error: "create" } : item)),
                error: "partial-import",
            };
        }

        credentials.push({
            username: row.username,
            displayName: row.displayName,
            role: row.role,
            password: temporaryPassword,
        });
    }

    return { imported: credentials.length, credentials };
}
