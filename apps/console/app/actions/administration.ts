"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError } from "@zentrix/package-api_client";
import type { MutationState, ResetPasswordState } from "@/app/actions/types";
import { requireAdmin } from "@/lib/admin-session";
import { creationError, creationRequest, type CreateClassState } from "@/lib/class-creation";

export type ImportRow = {
    rowNumber: number;
    mode: "unified" | "open";
    username: string;
    displayName: string;
    email: string | null;
    role: string;
    organizationId: string | null;
    error: string | null;
};
export type ImportState = {
    rows?: ImportRow[];
    credentials?: {
        mode: "unified" | "open";
        username: string;
        displayName: string;
        email: string | null;
        role: string;
        organizationId: string | null;
        password: string;
    }[];
    error?: string;
    imported?: number;
};

function csvText(formData: FormData) {
    return String(formData.get("csvText") ?? "");
}

export async function previewAccountCsvAction(_state: ImportState, formData: FormData): Promise<ImportState> {
    const { api } = await requireAdmin();
    try {
        const result = await api.admin.previewCsv(csvText(formData));
        return { rows: result.rows };
    } catch (error) {
        if (error instanceof ApiClientError) return { error: "invalid-csv" };
        throw error;
    }
}

export async function importAccountCsvAction(_state: ImportState, formData: FormData): Promise<ImportState> {
    const { api } = await requireAdmin();
    let result;
    try {
        result = await api.admin.importCsv(csvText(formData));
    } catch (error) {
        if (error instanceof ApiClientError) return { error: "invalid-csv" };
        throw error;
    }

    if (result.error) {
        return { rows: result.rows, credentials: result.credentials, error: result.error, imported: result.imported };
    }
    revalidatePath("/workspace/console/users");
    revalidatePath("/workspace/console/classes");
    revalidatePath("/workspace/console");
    return { imported: result.imported, credentials: result.credentials };
}

export async function createClassAction(_state: CreateClassState, formData: FormData): Promise<CreateClassState> {
    const { api } = await requireAdmin();
    const body = creationRequest(formData);
    if (!body) return { error: creationError(400) };
    try {
        const result = await api.admin.createClass(body);
        revalidatePath("/workspace/console/classes");
        if (!result?.classId) return { error: creationError(500) };
        return { classId: result.classId, name: body.name };
    } catch (error) {
        if (error instanceof ApiClientError) return { error: creationError(error.status) };
        throw error;
    }
}

export async function setMembershipAction(_state: { status?: "saved" | "error" }, formData: FormData): Promise<MutationState> {
    const classId = String(formData.get("classId") ?? "");
    const userId = String(formData.get("userId") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    const role = String(formData.get("role") ?? "student");
    const assignValue = String(formData.get("assign") ?? "");
    const assign = assignValue === "true";
    if (!classId || !userId || !reason || !["student", "teacher"].includes(role) || !["true", "false"].includes(assignValue)) {
        return { status: "error" as const };
    }

    const { api } = await requireAdmin();
    try {
        await api.admin.setMembership(classId, {
            role: role as "student" | "teacher",
            userId,
            assign,
            reason,
        });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" as const };
        throw error;
    }
    revalidatePath("/workspace/console/classes");
    revalidatePath(`/workspace/console/classes/${classId}`);
    return { status: "saved" as const };
}

export async function setAccountStatusAction(
    _state: { status?: "saved" | "error" },
    formData: FormData
): Promise<MutationState> {
    const userId = String(formData.get("userId") ?? "");
    const status = String(formData.get("status") ?? "disabled");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!userId || !reason || !["active", "disabled"].includes(status)) return { status: "error" as const };

    const { api } = await requireAdmin();
    try {
        await api.admin.setUserStatus(userId, { status: status as "active" | "disabled", reason });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" as const };
        throw error;
    }
    revalidatePath("/workspace/console/users");
    revalidatePath("/workspace/console/classes");
    return { status: "saved" as const };
}

export async function resetPasswordAction(
    _state: { temporaryPassword?: string; status?: "saved" | "error" },
    formData: FormData
): Promise<ResetPasswordState> {
    const userId = String(formData.get("userId") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    if (!userId || !reason) return { status: "error" as const };

    const { api } = await requireAdmin();
    let temporaryPassword: string;
    try {
        ({ temporaryPassword } = await api.admin.resetPassword(userId, { reason }));
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" as const };
        throw error;
    }
    revalidatePath("/workspace/console/users");
    return { status: "saved" as const, temporaryPassword };
}

export async function setUserRolesAction(_state: { status?: "saved" | "error" }, formData: FormData): Promise<MutationState> {
    const userId = String(formData.get("userId") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();
    const roles = formData
        .getAll("roles")
        .map((value) => String(value))
        .filter((value) => ["student", "teacher", "admin", "console"].includes(value));
    if (!userId || !reason || !roles.length) return { status: "error" as const };

    const { api } = await requireAdmin();
    try {
        await api.admin.updateUserRoles(userId, {
            roles: roles as ("student" | "teacher" | "admin" | "console")[],
            reason,
        });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" as const };
        throw error;
    }
    revalidatePath("/workspace/console/users");
    revalidatePath("/workspace/console/classes");
    return { status: "saved" as const };
}
