"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError } from "@zentrix/api-client";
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
