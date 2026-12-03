"use server";

import { randomUUID } from "node:crypto";
import { requireStudent } from "@/lib/student-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { persistNotebook } from "@/lib/notebook-server";
import { isExecutionAvailable } from "@/lib/execution-gate";

export type RunRequestState = { status?: "queued" | "unavailable" | "error"; runId?: string; revision?: number };

export type RunStatus =
    | { status: "queued" }
    | { status: "running" }
    | { status: "unknown" }
    | { status: "completed"; outputs: RunOutput[] }
    | { status: "failed"; outputs: RunOutput[] }
    | { status: "timeout"; reason: string }
    | { status: "resource_limit"; reason: string }
    | { status: "system_failure"; reason: string };

export type RunOutput = { index: number; stdout: string; stderr: string; failed: boolean };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function requestRunAction(_previous: RunRequestState, formData: FormData): Promise<RunRequestState> {
    const offeringId = String(formData.get("offeringId") ?? "");
    const taskId = String(formData.get("taskId") ?? "");
    const expectedRevision = Number(formData.get("revision"));
    const rawIndex = String(formData.get("cellIndex") ?? "");
    const cellIndex = rawIndex === "" ? null : Number(rawIndex);
    if (!uuidPattern.test(offeringId) || !uuidPattern.test(taskId)) return { status: "error" };
    if (cellIndex !== null && (!Number.isSafeInteger(cellIndex) || cellIndex < 0 || cellIndex > 1000)) {
        return { status: "error" };
    }

    let document: unknown;
    try {
        const rawDocument = String(formData.get("document") ?? "");
        if (new TextEncoder().encode(rawDocument).byteLength > 10 * 1024 * 1024) return { status: "error" };
        document = JSON.parse(rawDocument);
    } catch {
        return { status: "error" };
    }

    const { supabase, profile } = await requireStudent();
    try {
        const persisted = await persistNotebook({
            supabase,
            studentId: profile.user_id,
            offeringId,
            taskId,
            document,
            expectedRevision,
        });
        if (persisted.status !== "saved") return { status: "error" };
        if (!(await isExecutionAvailable(persisted.environmentKey))) return { status: "unavailable" };

        const { data, error } = await createAdminClient().rpc("server_request_notebook_run", {
            p_student_id: profile.user_id,
            p_offering_id: offeringId,
            p_task_id: taskId,
            p_idempotency_key: randomUUID(),
            p_document: persisted.document,
            p_cell_index: cellIndex,
        });
        if (error) return { status: error.code === "55000" ? "unavailable" : "error" };
        return { status: "queued", runId: String(data), revision: persisted.revision };
    } catch {
        return { status: "error" };
    }
}

export async function readRunStatusAction(runId: string): Promise<RunStatus> {
    if (!uuidPattern.test(runId)) return { status: "unknown" };
    const { supabase } = await requireStudent();
    const { data, error } = await supabase.from("execution_runs").select("status, result").eq("id", runId).maybeSingle();
    if (error || !data) return { status: "unknown" };

    const status = data.status as string;
    if (status === "queued" || status === "running") return { status };
    const result = (data.result ?? {}) as { outputs?: unknown; reason?: string };
    if (status === "timeout" || status === "resource_limit" || status === "system_failure") {
        return { status, reason: typeof result.reason === "string" ? result.reason : "unknown" };
    }
    if (!Array.isArray(result.outputs)) return { status: "unknown" };
    const outputs = result.outputs.flatMap((item): RunOutput[] => {
        if (!item || typeof item !== "object") return [];
        const candidate = item as Record<string, unknown>;
        if (typeof candidate.index !== "number") return [];
        return [
            {
                index: candidate.index,
                stdout: typeof candidate.stdout === "string" ? candidate.stdout : "",
                stderr: typeof candidate.stderr === "string" ? candidate.stderr : "",
                failed: candidate.failed === true,
            },
        ];
    });
    return { status: status === "failed" ? "failed" : "completed", outputs };
}
