"use server";

import { ApiClientError } from "@zentrix/package-api_client";
import { requireStudent } from "@/lib/student-session";

/** Explicit reload after a conflict; never replace the editor's local draft automatically. */
export async function reloadNotebookAction(offeringId: string, taskSlug: string) {
    const { api } = await requireStudent();
    try {
        const task = await api.student.task(offeringId, taskSlug);
        return task.workspace;
    } catch (error) {
        if (error instanceof ApiClientError) return null;
        throw error;
    }
}
