"use server";

import { randomBytes } from "node:crypto";
import { parse } from "csv-parse/sync";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-session";

type AccountRole = "student" | "teacher";
type ImportRow = { rowNumber: number; username: string; displayName: string; role: AccountRole; error: string | null };
export type ImportState = {
    rows?: ImportRow[];
    credentials?: { username: string; displayName: string; role: AccountRole; password: string }[];
    error?: string;
    imported?: number;
};

function normalizeCsv(text: string): ImportRow[] {
    const records = parse(text, {
        bom: true,
        columns: true,
        skip_empty_lines: true,
        trim: true,
        max_record_size: 8192,
    }) as Record<string, string>[];
    const seen = new Set<string>();
    return records.slice(0, 201).map((record, index) => {
        const username = String(record.username ?? "")
            .trim()
            .toLowerCase();
        const displayName = String(record.display_name ?? "").trim();
        const role = String(record.role ?? "")
            .trim()
            .toLowerCase();
        let error: string | null = null;
        if (!/^[a-z0-9._-]{3,40}$/.test(username)) error = "username";
        else if (!displayName || displayName.length > 80) error = "displayName";
        else if (role !== "student" && role !== "teacher") error = "role";
        else if (seen.has(username)) error = "duplicate";
        seen.add(username);
        return { rowNumber: index + 2, username, displayName, role: role as AccountRole, error };
    });
}

async function readImportRows(formData: FormData) {
    const text = String(formData.get("csvText") ?? "");
    if (!text || new TextEncoder().encode(text).byteLength > 2 * 1024 * 1024) throw new Error("size");
    const rows = normalizeCsv(text);
    if (rows.length === 0 || rows.length > 200) throw new Error("count");
    const admin = requireAdmin();
    const { admin: service, supabase } = await admin;
    const usernames = rows.filter((row) => !row.error).map((row) => row.username);
    const { data: existing, error } = usernames.length
        ? await service.from("profiles").select("username").in("username", usernames)
        : { data: [], error: null };
    if (error) throw new Error("lookup");
    const existingSet = new Set((existing ?? []).map((item) => item.username));
    const checked = rows.map((row) => (row.error ? row : existingSet.has(row.username) ? { ...row, error: "exists" } : row));
    return { checked, service, supabase };
}

export async function previewAccountCsvAction(_state: ImportState, formData: FormData): Promise<ImportState> {
    try {
        const { checked } = await readImportRows(formData);
        return { rows: checked };
    } catch {
        return { error: "invalid-csv" };
    }
}

export async function importAccountCsvAction(_state: ImportState, formData: FormData): Promise<ImportState> {
    let checked: ImportRow[];
    let service: Awaited<ReturnType<typeof requireAdmin>>["admin"];
    let supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"];
    try {
        const parsed = await readImportRows(formData);
        checked = parsed.checked;
        service = parsed.service;
        supabase = parsed.supabase;
    } catch {
        return { error: "invalid-csv" };
    }

    if (checked.some((row) => row.error)) return { rows: checked, error: "has-errors" };
    const credentials: NonNullable<ImportState["credentials"]> = [];
    for (const row of checked) {
        const temporaryPassword = randomBytes(24).toString("base64url");
        const { data, error } = await service.auth.admin.createUser({
            email: `${row.username}@app.zentrix`,
            password: temporaryPassword,
            email_confirm: true,
        });
        if (error || !data.user) {
            return {
                rows: checked.map((item) => (item.username === row.username ? { ...item, error: "create" } : item)),
                error: "partial-import",
                credentials,
            };
        }
        const { error: profileError } = await supabase.rpc("admin_create_profile", {
            p_user_id: data.user.id,
            p_username: row.username,
            p_display_name: row.displayName,
            p_role: row.role,
        });
        if (profileError) {
            await service.auth.admin.deleteUser(data.user.id);
            return {
                rows: checked.map((item) => (item.username === row.username ? { ...item, error: "create" } : item)),
                error: "partial-import",
                credentials,
            };
        }
        credentials.push({ username: row.username, displayName: row.displayName, role: row.role, password: temporaryPassword });
    }
    revalidatePath("/users");
    revalidatePath("/");
    return { imported: credentials.length, credentials };
}

export async function createClassAction(_state: { status?: "saved" | "error" }, formData: FormData) {
    const name = String(formData.get("name") ?? "").trim();
    const timezone = String(formData.get("timezone") ?? "").trim();
    if (!name || name.length > 120 || !timezone) return { status: "error" as const };
    try {
        const { supabase } = await requireAdmin();
        const { error } = await supabase.rpc("admin_create_class", { p_name: name, p_timezone: timezone });
        if (error) return { status: "error" as const };
        revalidatePath("/users");
        return { status: "saved" as const };
    } catch {
        return { status: "error" as const };
    }
}

export async function setMembershipAction(_state: { status?: "saved" | "error" }, formData: FormData) {
    const classId = String(formData.get("classId") ?? "");
    const userId = String(formData.get("userId") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    const role = String(formData.get("role") ?? "student");
    const assignValue = String(formData.get("assign") ?? "");
    const assign = assignValue === "true";
    if (!classId || !userId || !reason || !["student", "teacher"].includes(role) || !["true", "false"].includes(assignValue))
        return { status: "error" as const };
    try {
        const { supabase } = await requireAdmin();
        const { error } =
            role === "teacher"
                ? await supabase.rpc("admin_set_class_teacher", {
                      p_class_id: classId,
                      p_teacher_id: userId,
                      p_assign: assign,
                      p_reason: reason,
                  })
                : await supabase.rpc("admin_set_class_member", {
                      p_class_id: classId,
                      p_student_id: userId,
                      p_assign: assign,
                      p_reason: reason,
                  });
        if (error) return { status: "error" as const };
        revalidatePath("/users");
        return { status: "saved" as const };
    } catch {
        return { status: "error" as const };
    }
}

export async function setAccountStatusAction(_state: { status?: "saved" | "error" }, formData: FormData) {
    const userId = String(formData.get("userId") ?? "");
    const status = String(formData.get("status") ?? "disabled");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!userId || !reason || !["active", "disabled"].includes(status)) return { status: "error" as const };
    try {
        const { supabase, admin } = await requireAdmin();
        const { error } = await supabase.rpc("admin_set_user_status", {
            p_user_id: userId,
            p_status: status,
            p_reason: reason,
        });
        if (error) return { status: "error" as const };
        await admin.auth.admin.updateUserById(userId, { ban_duration: status === "disabled" ? "876000h" : "none" });
        revalidatePath("/users");
        return { status: "saved" as const };
    } catch {
        return { status: "error" as const };
    }
}

export async function resetPasswordAction(
    _state: { temporaryPassword?: string; status?: "saved" | "error" },
    formData: FormData
) {
    const userId = String(formData.get("userId") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!userId || !reason) return { status: "error" as const };
    const temporaryPassword = randomBytes(24).toString("base64url");
    try {
        const { supabase, admin, profile } = await requireAdmin();
        if (userId === profile.user_id) return { status: "error" as const };
        const { error: resetError } = await supabase.rpc("admin_mark_password_reset", { p_user_id: userId, p_reason: reason });
        if (resetError) return { status: "error" as const };
        const { error: authError } = await admin.auth.admin.updateUserById(userId, { password: temporaryPassword });
        if (authError) return { status: "error" as const };
        revalidatePath("/users");
        return { status: "saved" as const, temporaryPassword };
    } catch {
        return { status: "error" as const };
    }
}
