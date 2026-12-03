"use server";

import { revalidatePath } from "next/cache";
import { requireTeacher } from "@/lib/teacher-session";

export type TeacherMutationState = { status?: "saved" | "error" };

export async function createOfferingAction(_state: TeacherMutationState, formData: FormData): Promise<TeacherMutationState> {
    const classId = String(formData.get("classId") ?? "");
    const versionId = String(formData.get("versionId") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const timezone = String(formData.get("timezone") ?? "").trim();
    if (!classId || !versionId || !name || !timezone) return { status: "error" };
    try {
        const { supabase } = await requireTeacher();
        const { error } = await supabase.rpc("teacher_create_offering", {
            p_class_id: classId,
            p_version_id: versionId,
            p_name: name,
            p_timezone: timezone,
        });
        if (error) return { status: "error" };
        revalidatePath("/classes");
        return { status: "saved" };
    } catch {
        return { status: "error" };
    }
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
    try {
        const { supabase } = await requireTeacher();
        const { error } = await supabase.rpc("teacher_save_offering_rules", {
            p_offering_id: offeringId,
            p_lesson_rules: lessonRules,
            p_task_rules: taskRules,
        });
        if (error) return { status: "error" };
        revalidatePath("/classes");
        return { status: "saved" };
    } catch {
        return { status: "error" };
    }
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
    )
        return { status: "error" };
    try {
        const { supabase } = await requireTeacher();
        const { error } = await supabase.rpc("teacher_grade_submission", {
            p_submission_id: submissionId,
            p_rubric: rubric,
            p_manual_score: manualScore,
            p_feedback: feedback,
            p_decision: decision,
            p_reason: reason || null,
        });
        if (error) return { status: "error" };
        revalidatePath("/grading");
        revalidatePath(`/grading/${submissionId}`);
        return { status: "saved" };
    } catch {
        return { status: "error" };
    }
}
