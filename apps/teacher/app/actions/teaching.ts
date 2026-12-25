"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError } from "@zentrix/package-api_client";
import { requireTeacher } from "@/lib/teacher-session";

export type TeacherMutationState = { status?: "saved" | "error" };

async function mutate(action: () => Promise<unknown>): Promise<TeacherMutationState> {
    try {
        await action();
        return { status: "saved" };
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
}

export async function createOfferingAction(_state: TeacherMutationState, formData: FormData): Promise<TeacherMutationState> {
    const classId = String(formData.get("classId") ?? "");
    const versionId = String(formData.get("versionId") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const timezone = String(formData.get("timezone") ?? "").trim();
    if (!classId || !versionId || !name || !timezone) return { status: "error" };

    const { api } = await requireTeacher();
    const result = await mutate(() => api.teacher.createOffering({ classId, versionId, name, timezone }));
    if (result.status === "saved") revalidatePath("/portal/classes");
    return result;
}

export async function saveOfferingRulesAction(_state: TeacherMutationState, formData: FormData): Promise<TeacherMutationState> {
    const offeringId = String(formData.get("offeringId") ?? "");
    let lessonRules: unknown;
    let taskRules: unknown;
    try {
        lessonRules = JSON.parse(String(formData.get("lessonRules") ?? "[]"));
        taskRules = JSON.parse(String(formData.get("taskRules") ?? "[]"));
    } catch {
        return { status: "error" };
    }
    if (!offeringId || !Array.isArray(lessonRules) || !Array.isArray(taskRules)) return { status: "error" };

    const { api } = await requireTeacher();
    const result = await mutate(() => api.teacher.saveOfferingRules(offeringId, { lessonRules, taskRules }));
    if (result.status === "saved") revalidatePath("/portal/classes");
    return result;
}

export async function gradeSubmissionAction(_state: TeacherMutationState, formData: FormData): Promise<TeacherMutationState> {
    const submissionId = String(formData.get("submissionId") ?? "");
    const manualScore = Number(formData.get("manualScore"));
    const feedback = String(formData.get("feedback") ?? "");
    const decision = String(formData.get("decision") ?? "");
    const reason = String(formData.get("reason") ?? "");
    let rubric: unknown;
    try {
        rubric = JSON.parse(String(formData.get("rubric") ?? "{}"));
    } catch {
        return { status: "error" };
    }
    if (
        !submissionId ||
        !Number.isFinite(manualScore) ||
        !["passed", "needs_revision"].includes(decision) ||
        typeof rubric !== "object" ||
        rubric === null ||
        Array.isArray(rubric)
    ) {
        return { status: "error" };
    }

    const { api } = await requireTeacher();
    const result = await mutate(() =>
        api.teacher.grade(submissionId, {
            rubric: rubric as Record<string, unknown>,
            manualScore,
            feedback,
            decision: decision as "passed" | "needs_revision",
            reason: reason || null,
        })
    );
    if (result.status === "saved") {
        revalidatePath("/portal/grading");
        revalidatePath(`/portal/grading/${submissionId}`);
    }
    return result;
}

export type RegistrationKeyState = { status?: "saved" | "error"; code?: string; message?: string };

function parseExpiry(value: string): string | null | "invalid" {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return "invalid";
    const date = new Date(`${trimmed}:00+08:00`);
    if (Number.isNaN(date.getTime())) return "invalid";
    return date.toISOString();
}

export async function createRegistrationKeyAction(
    _state: RegistrationKeyState,
    formData: FormData
): Promise<RegistrationKeyState> {
    const classId = String(formData.get("classId") ?? "");
    const maxUses = Number(formData.get("maxUses") ?? 50);
    const expiresAt = parseExpiry(String(formData.get("expiresAt") ?? ""));
    if (!classId || !Number.isSafeInteger(maxUses) || maxUses < 1 || maxUses > 500 || expiresAt === "invalid") {
        return { status: "error", message: "请检查班级、可用次数和有效期。" };
    }

    const { api } = await requireTeacher();
    try {
        const result = await api.teacher.createRegistrationKey({ classId, maxUses, expiresAt });
        revalidatePath("/portal/classes");
        return { status: "saved", code: result.code, message: `已生成注册 Key：${result.code}` };
    } catch (error) {
        if (error instanceof ApiClientError) {
            return {
                status: "error",
                message:
                    error.code === "forbidden" ? "只有该班级的授课教师可以生成注册 Key。" : "注册 Key 生成失败，请稍后重试。",
            };
        }
        throw error;
    }
}

export async function revokeRegistrationKeyAction(
    _state: RegistrationKeyState,
    formData: FormData
): Promise<RegistrationKeyState> {
    const keyId = String(formData.get("keyId") ?? "");
    if (!keyId) return { status: "error", message: "缺少注册 Key。" };

    const { api } = await requireTeacher();
    try {
        await api.teacher.revokeRegistrationKey(keyId);
        revalidatePath("/portal/classes");
        return { status: "saved", message: "注册 Key 已撤销。" };
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error", message: "撤销失败，请稍后重试。" };
        throw error;
    }
}
