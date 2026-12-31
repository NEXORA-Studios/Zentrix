"use server";

import { revalidatePath } from "next/cache";
import { workspacePath } from "@zentrix/package-api_client/workspace-path";
import { ApiClientError, type TeacherWorkspaceTarget } from "@zentrix/package-api_client";
import { requireTeacherWrite } from "@/lib/teacher-session";

export async function createTeacherClassAction(
    target: TeacherWorkspaceTarget,
    _state: { message?: string; saved?: boolean },
    formData: FormData
) {
    const name = String(formData.get("name") ?? "").trim();
    const timezone = String(formData.get("timezone") ?? "").trim();
    if (!name || !timezone) return { message: "请填写班级名称和时区。", saved: false };
    const session = await requireTeacherWrite();
    if (!session) return { message: "未确认有效的建班授权，请刷新后重试。", saved: false };
    const { api, workspace } = session;
    try {
        await api.teacher.createClass({ ...target, name, timezone });
    } catch (error) {
        if (!(error instanceof ApiClientError)) throw error;
        return {
            message: [400, 403, 409].includes(error.status) ? error.message : "建班未确认，请刷新班级列表后再试。",
            saved: false,
        };
    }
    revalidatePath(workspacePath("/classes", workspace));
    revalidatePath(workspacePath("", workspace));
    return { message: `已创建班级「${name}」。`, saved: true };
}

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

    const session = await requireTeacherWrite();
    if (!session) return { status: "error" };
    const { api, workspace } = session;
    const result = await mutate(() => api.teacher.createOffering({ classId, versionId, name, timezone }));
    if (result.status === "saved") revalidatePath(workspacePath("/classes", workspace));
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

    const session = await requireTeacherWrite();
    if (!session) return { status: "error" };
    const { api, workspace } = session;
    const result = await mutate(() => api.teacher.saveOfferingRules(offeringId, { lessonRules, taskRules }));
    if (result.status === "saved") revalidatePath(workspacePath("/classes", workspace));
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

    const session = await requireTeacherWrite();
    if (!session) return { status: "error" };
    const { api, workspace } = session;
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
        revalidatePath(workspacePath("/grading", workspace));
        revalidatePath(workspacePath(`/grading/${submissionId}`, workspace));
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

    const session = await requireTeacherWrite();
    if (!session) return { status: "error", message: "未确认有效的教学授权，请刷新后重试。" };
    const { api, workspace } = session;
    try {
        const result = await api.teacher.createRegistrationKey({ classId, maxUses, expiresAt });
        revalidatePath(workspacePath("/classes", workspace));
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

    const session = await requireTeacherWrite();
    if (!session) return { status: "error", message: "未确认有效的教学授权，请刷新后重试。" };
    const { api, workspace } = session;
    try {
        await api.teacher.revokeRegistrationKey(keyId);
        revalidatePath(workspacePath("/classes", workspace));
        return { status: "saved", message: "注册 Key 已撤销。" };
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error", message: "撤销失败，请稍后重试。" };
        throw error;
    }
}
