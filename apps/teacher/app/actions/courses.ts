"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/package-api_client";
import { requireTeacherWrite } from "@/lib/teacher-session";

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

async function mutate(action: () => Promise<unknown>): Promise<TeacherActionState> {
    try {
        await action();
        return { success: true };
    } catch (error) {
        if (error instanceof ApiClientError) return { error: true };
        throw error;
    }
}

export async function createCourseAction(formData: FormData): Promise<void> {
    const slug = text(formData, "slug").toLowerCase();
    const title = text(formData, "title");
    const summary = text(formData, "summary");
    if (!slugPattern.test(slug) || !title || title.length > 180 || summary.length > 4000)
        redirect("/portal/courses?error=invalid");

    const session = await requireTeacherWrite(true);
    if (!session) redirect("/portal/courses?error=authorization");
    const { api } = session;
    let courseId: string;
    try {
        ({ courseId } = await api.teacher.createCourse({ slug, title, summary }));
    } catch (error) {
        if (error instanceof ApiClientError) redirect("/portal/courses?error=create");
        throw error;
    }
    revalidatePath("/portal/courses");
    redirect(`/portal/courses/${courseId}`);
}

export async function saveCourseAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const courseId = text(formData, "courseId");
    const title = text(formData, "title");
    const slug = text(formData, "slug").toLowerCase();
    const summary = text(formData, "summary");
    const versionTitle = text(formData, "versionTitle");
    const description = text(formData, "description");
    if (!courseId || !slugPattern.test(slug) || !title || !versionTitle) return { error: true };

    const session = await requireTeacherWrite(true);
    if (!session) return { error: true };
    const { api } = session;
    const result = await mutate(() => api.teacher.saveCourse(courseId, { title, slug, summary, versionTitle, description }));
    if (!result.error) {
        revalidatePath(`/portal/courses/${courseId}`);
        revalidatePath("/portal/courses");
    }
    return result;
}

export async function createCourseVersionAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const courseId = text(formData, "courseId");
    const title = text(formData, "title");
    const description = String(formData.get("description") ?? "");
    if (!courseId || !title || title.length > 180 || description.length > 10000) return { error: true };

    const session = await requireTeacherWrite(true);
    if (!session) return { error: true };
    const { api } = session;
    try {
        const { versionId } = await api.teacher.createVersion(courseId, { title, description });
        revalidatePath(`/portal/courses/${courseId}`, "page");
        revalidatePath(`/portal/courses/${courseId}/${versionId}/edit`);
        revalidatePath(`/portal/courses/${courseId}/${versionId}`);
        redirect(`/portal/courses/${courseId}/${versionId}/edit`);
    } catch (error) {
        if (error instanceof ApiClientError) return { error: true };
        throw error;
    }
}

export async function saveCourseVersionAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const versionId = text(formData, "versionId");
    const title = text(formData, "title");
    const description = String(formData.get("description") ?? "");
    if (!versionId || !title || title.length > 180 || description.length > 10000) return { error: true };

    const session = await requireTeacherWrite(true);
    if (!session) return { error: true };
    const { api } = session;
    const result = await mutate(() => api.teacher.saveVersion(versionId, { title, description }));
    if (!result.error) revalidatePath("/portal/courses");
    return result;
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
    ) {
        return { error: true };
    }

    const session = await requireTeacherWrite(true);
    if (!session) return { error: true };
    const { api } = session;
    const result = await mutate(() =>
        api.teacher.saveLesson(versionId, {
            lessonId,
            slug,
            title,
            contentMarkdown: content,
            position,
            required,
            availableFrom,
        })
    );
    if (!result.error) revalidatePath("/portal/courses");
    return result;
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
    if (!versionId || !lessonId || !title || !Array.isArray(questions) || questions.length < 1 || questions.length > 100) {
        return { error: true };
    }

    const session = await requireTeacherWrite(true);
    if (!session) return { error: true };
    const { api } = session;
    const result = await mutate(() => api.teacher.saveLessonCheck(versionId, { lessonId, title, passingScore, questions }));
    if (!result.error) revalidatePath("/portal/courses");
    return result;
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
    ) {
        return { error: true };
    }

    const session = await requireTeacherWrite(true);
    if (!session) return { error: true };
    const { api } = session;
    const result = await mutate(() =>
        api.teacher.saveTask(versionId, {
            taskId,
            slug,
            title,
            instructionsMarkdown: instructions,
            position,
            environmentKey,
            required,
            notebookTemplate: template,
            testConfig,
            gradingRubric,
            availableFrom,
            dueAt,
            autoTestWeight: autoWeight,
            manualWeight,
            passingScore,
            minimumAutoScore,
            minimumManualScore,
        })
    );
    if (!result.error) revalidatePath("/portal/courses");
    return result;
}

export async function submitCourseAction(_state: TeacherActionState, formData: FormData): Promise<TeacherActionState> {
    const courseId = text(formData, "courseId");
    if (!courseId) return { error: true };

    const session = await requireTeacherWrite(true);
    if (!session) return { error: true };
    const { api } = session;
    const result = await mutate(() => api.teacher.submitCourse(courseId));
    if (!result.error) {
        revalidatePath("/portal/courses");
        revalidatePath(`/portal/courses/${courseId}`);
    }
    return result;
}
