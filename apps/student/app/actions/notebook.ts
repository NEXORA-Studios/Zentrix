"use server";

import { requireStudent } from "@/lib/student-session";
import { persistNotebook } from "@/lib/notebook-server";

export type SaveNotebookResult =
    { status: "saved"; revision: number } | { status: "conflict" | "unavailable" | "invalid" | "failed" };

export async function saveNotebookAction(
    offeringId: string,
    taskId: string,
    document: unknown,
    expectedRevision: number
): Promise<SaveNotebookResult> {
    const { supabase, profile } = await requireStudent();
    try {
        const result = await persistNotebook({
            supabase,
            studentId: profile.user_id,
            offeringId,
            taskId,
            document,
            expectedRevision,
        });
        if (result.status !== "saved") return { status: result.status };
        return { status: "saved", revision: result.revision };
    } catch {
        return { status: "failed" };
    }
}
