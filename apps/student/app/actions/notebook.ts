"use server";

import { ApiClientError, type SaveNotebookResult } from "@zentrix/package-api_client";
import { requireStudent } from "@/lib/student-session";

export type { SaveNotebookResult };

export async function saveNotebookAction(
    offeringId: string,
    taskId: string,
    document: unknown,
    expectedRevision: number
): Promise<SaveNotebookResult> {
    const { api } = await requireStudent();
    try {
        return await api.student.saveNotebook({ offeringId, taskId, document, expectedRevision });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "failed" };
        throw error;
    }
}
