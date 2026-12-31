"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError, type SubmitNotebookResult } from "@zentrix/package-api_client";
import { workspacePath } from "@zentrix/package-api_client/workspace-path";
import { requireStudent } from "@/lib/student-session";

export type { SubmitNotebookResult };

export async function submitNotebookAction(
    _previousState: SubmitNotebookResult,
    formData: FormData
): Promise<SubmitNotebookResult> {
    const offeringId = String(formData.get("offeringId") ?? "");
    const taskId = String(formData.get("taskId") ?? "");
    const taskSlug = String(formData.get("taskSlug") ?? "");
    const expectedRevision = Number(formData.get("revision"));

    let document: unknown;
    try {
        document = JSON.parse(String(formData.get("document") ?? ""));
    } catch {
        return { status: "error" };
    }

    const { api, workspace } = await requireStudent();
    try {
        const result = await api.student.submitNotebook({ offeringId, taskId, revision: expectedRevision, document });
        if (result.status === "queued") revalidatePath(workspacePath(`/courses/${offeringId}/tasks/${taskSlug}`, workspace?.id));
        return result;
    } catch (error) {
        if (error instanceof ApiClientError) return { status: error.code === "pending" ? "pending" : "error" };
        throw error;
    }
}
