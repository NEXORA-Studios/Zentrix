"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireStudent } from "@/lib/student-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { persistNotebook } from "@/lib/notebook-server";
import { isExecutionAvailable } from "@/lib/execution-gate";

export type SubmitNotebookState = { status?: "queued" | "pending" | "unavailable" | "error" };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function submitNotebookAction(
    _previousState: SubmitNotebookState,
    formData: FormData
): Promise<SubmitNotebookState> {
    const offeringId = String(formData.get("offeringId") ?? "");
    const taskId = String(formData.get("taskId") ?? "");
    const taskSlug = String(formData.get("taskSlug") ?? "");
    const expectedRevision = Number(formData.get("revision"));
    if (!uuidPattern.test(offeringId) || !uuidPattern.test(taskId) || !/^[a-z0-9-]{2,100}$/.test(taskSlug)) {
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
        const { data: pending, error: pendingError } = await supabase
            .from("submission_snapshots")
            .select("id")
            .eq("student_id", profile.user_id)
            .eq("offering_id", offeringId)
            .eq("task_id", taskId)
            .in("status", ["queued", "running"])
            .limit(1);
        if (pendingError) return { status: "error" };
        if (pending?.length) return { status: "pending" };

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

        const { error } = await createAdminClient().rpc("server_submit_notebook_snapshot", {
            p_student_id: profile.user_id,
            p_offering_id: offeringId,
            p_task_id: taskId,
            p_idempotency_key: randomUUID(),
            p_document_snapshot: persisted.document,
        });

        if (error) return { status: error.code === "23505" ? "pending" : "error" };

        revalidatePath(`/courses/${offeringId}/tasks/${taskSlug}`);
        return { status: "queued" };
    } catch {
        return { status: "error" };
    }
}
