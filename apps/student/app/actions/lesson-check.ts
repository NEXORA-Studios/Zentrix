"use server";

import { revalidatePath } from "next/cache";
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

    const { supabase } = await requireStudent();
    const { data, error } = await supabase.rpc("submit_lesson_check", {
        p_check_id: checkId,
        p_offering_id: offeringId,
        p_answers: answers,
    });
    if (error || !data || typeof data !== "object") return { error: true };

    const result = data as { score?: unknown; passed?: unknown };
    if (typeof result.score !== "number" || typeof result.passed !== "boolean") return { error: true };

    revalidatePath(`/courses/${offeringId}/lessons/${lessonPath}`);
    return { result: { score: result.score, passed: result.passed } };
}
