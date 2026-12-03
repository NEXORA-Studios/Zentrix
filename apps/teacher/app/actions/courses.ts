"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/teacher-session";

export type TeacherActionState = { error?: boolean; success?: boolean };

const slugPattern = /^[a-z0-9-]{2,100}$/;

function text(formData: FormData, key: string) {
    return String(formData.get(key) ?? "").trim();
}

function timestamp(value: string) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function createCourseAction(formData: FormData): Promise<void> {
    const slug = text(formData, "slug").toLowerCase();
    const title = text(formData, "title");
    const summary = text(formData, "summary");
    if (!slugPattern.test(slug) || !title || title.length > 180 || summary.length > 4000) redirect("/courses?error=invalid");

    const { supabase } = await requireTeacher();
    const { data, error } = await supabase.rpc("teacher_create_course", {
        p_slug: slug,
        p_title: title,
        p_summary: summary,
    });
    if (error || typeof data !== "string") redirect("/courses?error=create");
    revalidatePath("/courses");
    redirect(`/courses/${data}`);
}

export async function saveCourseAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const courseId = text(formData, "courseId");
    const title = text(formData, "title");
    const slug = text(formData, "slug").toLowerCase();
    const summary = text(formData, "summary");
    const versionTitle = text(formData, "versionTitle");
    const description = text(formData, "description");
    if (!courseId || !slugPattern.test(slug) || !title || !versionTitle) return { error: true };

    try {
        const { supabase } = await requireTeacher();
        const { error } = await supabase.rpc("teacher_save_course", {
            p_course_id: courseId,
            p_title: title,
            p_slug: slug,
            p_summary: summary,
            p_version_title: versionTitle,
            p_description: description,
        });
        if (error) return { error: true };
        revalidatePath(`/courses/${courseId}`);
        revalidatePath("/courses");
        return { success: true };
    } catch {
        return { error: true };
    }
}

export async function createCourseVersionAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const courseId = text(formData, "courseId");
    const title = text(formData, "title");
    const description = String(formData.get("description") ?? "");
    if (!courseId || !title || title.length > 180 || description.length > 10000) return { error: true };
    try {
        const { supabase } = await requireTeacher();
        const { error } = await supabase.rpc("teacher_create_course_version", {
            p_course_id: courseId,
            p_title: title,
            p_description: description,
        });
        if (error) return { error: true };
        revalidatePath(`/courses/${courseId}`);
        return { success: true };
    } catch {
        return { error: true };
    }
}

export async function saveCourseVersionAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const versionId = text(formData, "versionId");
    const title = text(formData, "title");
    const description = String(formData.get("description") ?? "");
    if (!versionId || !title || title.length > 180 || description.length > 10000) return { error: true };
    try {
        const { supabase } = await requireTeacher();
        const { error } = await supabase.rpc("teacher_save_course_version", {
            p_version_id: versionId,
            p_title: title,
            p_description: description,
        });
        if (error) return { error: true };
        revalidatePath("/courses");
        return { success: true };
    } catch {
        return { error: true };
    }
}

export async function saveLessonAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const versionId = text(formData, "versionId");
    const lessonId = text(formData, "lessonId") || null;
    const slug = text(formData, "slug").toLowerCase();
    const title = text(formData, "title");
    const content = String(formData.get("content") ?? "");
    const position = Number(text(formData, "position"));
    const required = formData.get("required") === "on";
    const availableFrom = timestamp(text(formData, "availableFrom"));
    if (
        !versionId ||
        !slugPattern.test(slug) ||
        !title ||
        !Number.isSafeInteger(position) ||
        position < 0 ||
        content.length > 250000
    )
        return { error: true };

    try {
        const { supabase } = await requireTeacher();
        const { error } = await supabase.rpc("teacher_save_lesson", {
            p_version_id: versionId,
            p_lesson_id: lessonId,
            p_slug: slug,
            p_title: title,
            p_content_markdown: content,
            p_position: position,
            p_required: required,
            p_available_from: availableFrom,
        });
        if (error) return { error: true };
        revalidatePath("/courses");
        return { success: true };
    } catch {
        return { error: true };
    }
}

export async function saveLessonCheckAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const versionId = text(formData, "versionId");
    const lessonId = text(formData, "lessonId");
    const title = text(formData, "title");
    const passingScore = Number(text(formData, "passingScore"));
    let questions: unknown;
    try {
        questions = JSON.parse(String(formData.get("questions") ?? "[]"));
    } catch {
        return { error: true };
    }
    if (!versionId || !lessonId || !title || !Array.isArray(questions) || questions.length < 1 || questions.length > 100)
        return { error: true };

    try {
        const { supabase } = await requireTeacher();
        const { error } = await supabase.rpc("teacher_save_lesson_check", {
            p_version_id: versionId,
            p_lesson_id: lessonId,
            p_check_title: title,
            p_passing_score: passingScore,
            p_questions: questions,
        });
        if (error) return { error: true };
        revalidatePath("/courses");
        return { success: true };
    } catch {
        return { error: true };
    }
}

export async function saveTaskAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const versionId = text(formData, "versionId");
    const taskId = text(formData, "taskId") || null;
    const slug = text(formData, "slug").toLowerCase();
    const title = text(formData, "title");
    const instructions = String(formData.get("instructions") ?? "");
    const position = Number(text(formData, "position"));
    const environmentKey = text(formData, "environmentKey");
    const autoWeight = Number(text(formData, "autoTestWeight"));
    const manualWeight = Number(text(formData, "manualWeight"));
    const passingScore = Number(text(formData, "passingScore"));
    const minimumAutoInput = text(formData, "minimumAutoScore");
    const minimumManualInput = text(formData, "minimumManualScore");
    const minimumAutoScore = minimumAutoInput ? Number(minimumAutoInput) : null;
    const minimumManualScore = minimumManualInput ? Number(minimumManualInput) : null;
    const required = formData.get("required") === "on";
    const availableFrom = timestamp(text(formData, "availableFrom"));
    const dueAt = timestamp(text(formData, "dueAt"));
    let template: unknown;
    let testConfig: unknown;
    let gradingRubric: unknown;
    try {
        template = JSON.parse(String(formData.get("template") ?? "{}"));
        testConfig = JSON.parse(String(formData.get("testConfig") ?? "{}"));
        gradingRubric = JSON.parse(String(formData.get("gradingRubric") ?? "{}"));
    } catch {
        return { error: true };
    }
    if (
        !versionId ||
        !slugPattern.test(slug) ||
        !title ||
        !Number.isSafeInteger(position) ||
        position < 0 ||
        autoWeight + manualWeight !== 100 ||
        !Number.isFinite(passingScore) ||
        (minimumAutoScore !== null && (!Number.isFinite(minimumAutoScore) || minimumAutoScore < 0 || minimumAutoScore > 100)) ||
        (minimumManualScore !== null &&
            (!Number.isFinite(minimumManualScore) || minimumManualScore < 0 || minimumManualScore > 100))
    )
        return { error: true };

    try {
        const { supabase } = await requireTeacher();
        const { error } = await supabase.rpc("teacher_save_task", {
            p_version_id: versionId,
            p_task_id: taskId,
            p_slug: slug,
            p_title: title,
            p_instructions_markdown: instructions,
            p_required: required,
            p_position: position,
            p_environment_key: environmentKey,
            p_notebook_template: template,
            p_test_config: testConfig,
            p_grading_rubric: gradingRubric,
            p_available_from: availableFrom,
            p_due_at: dueAt,
            p_auto_test_weight: autoWeight,
            p_manual_weight: manualWeight,
            p_passing_score: passingScore,
            p_minimum_auto_score: minimumAutoScore,
            p_minimum_manual_score: minimumManualScore,
        });
        if (error) return { error: true };
        revalidatePath("/courses");
        return { success: true };
    } catch {
        return { error: true };
    }
}

export async function submitCourseAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const courseId = text(formData, "courseId");
    if (!courseId) return { error: true };
    try {
        const { supabase } = await requireTeacher();
        const { error } = await supabase.rpc("teacher_submit_course_for_review", { p_course_id: courseId });
        if (error) return { error: true };
        revalidatePath("/courses");
        revalidatePath(`/courses/${courseId}`);
        return { success: true };
    } catch {
        return { error: true };
    }
}
