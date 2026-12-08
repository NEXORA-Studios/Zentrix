"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError } from "@zentrix/api-client";
import { requireStudent } from "@/lib/student-session";

export type CheckState = {
    error?: boolean;
    result?: { score: number; passed: boolean };
};

export async function submitCheckAction(_previousState: CheckState, formData: FormData): Promise<CheckState> {
    const offeringId = String(formData.get("offeringId") ?? "");
    const checkId = String(formData.get("checkId") ?? "");
    const lessonPath = String(formData.get("lessonPath") ?? "");
    let answers: unknown;

    try {
        answers = JSON.parse(String(formData.get("answers") ?? "{}"));
    } catch {
        return { error: true };
    }
    if (typeof answers !== "object" || answers === null || Array.isArray(answers)) return { error: true };

    const { api } = await requireStudent();
    try {
        const result = await api.student.submitLessonCheck({
            offeringId,
            checkId,
            answers: answers as Record<string, string | string[]>,
        });
        revalidatePath(`/portal/courses/${offeringId}/lessons/${lessonPath}`);
        return { result };
    } catch (error) {
        if (error instanceof ApiClientError) return { error: true };
        throw error;
    }
}
