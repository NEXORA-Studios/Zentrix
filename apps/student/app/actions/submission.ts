"use server";

import { revalidatePath } from "next/cache";
import { ApiClientError, type SubmitNotebookResult } from "@zentrix/package-api_client";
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

    const { api } = await requireStudent();
    try {
        const result = await api.student.submitNotebook({ offeringId, taskId, revision: expectedRevision, document });
        if (result.status === "queued") revalidatePath(`/portal/courses/${offeringId}/tasks/${taskSlug}`);
        return result;
    } catch (error) {
        if (error instanceof ApiClientError) return { status: error.code === "pending" ? "pending" : "error" };
        throw error;
    }
}
