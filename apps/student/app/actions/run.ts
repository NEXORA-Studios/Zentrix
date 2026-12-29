"use server";

import { ApiClientError, type RunRequestResult, type RunStatus } from "@zentrix/package-api_client";
import { requireStudent } from "@/lib/student-session";

export type { RunRequestResult, RunStatus };
export type { RunOutput } from "@zentrix/package-api_client";

export async function requestRunAction(_previous: RunRequestResult, formData: FormData): Promise<RunRequestResult> {
    const offeringId = String(formData.get("offeringId") ?? "");
    const taskId = String(formData.get("taskId") ?? "");
    const expectedRevision = Number(formData.get("revision"));
    const rawIndex = String(formData.get("cellIndex") ?? "");
    const cellIndex = rawIndex === "" ? null : Number(rawIndex);

    let document: unknown;
    try {
        document = JSON.parse(String(formData.get("document") ?? ""));
    } catch {
        return { status: "error" };
    }

    const { api } = await requireStudent();
    try {
        // Return the API result unchanged: an unavailable/error run can still have a committed draft revision.
        return await api.student.requestRun({
            offeringId,
            taskId,
            revision: expectedRevision,
            document,
            cellIndex,
        });
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "error" };
        throw error;
    }
}

export async function readRunStatusAction(runId: string): Promise<RunStatus> {
    const { api } = await requireStudent();
    try {
        return await api.student.runStatus(runId);
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "unknown" };
        throw error;
    }
}
