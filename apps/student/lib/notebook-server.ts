import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { sanitizeNotebook, type NotebookDocument } from "@/lib/notebook";

export type NotebookPersistResult =
    | { status: "saved"; revision: number; document: NotebookDocument; environmentKey: string }
    | { status: "conflict" | "unavailable" | "invalid" | "failed" };

type ServerClient = Awaited<ReturnType<typeof createClient>>;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function persistNotebook({
    supabase,
    studentId,
    offeringId,
    taskId,
    document,
    expectedRevision,
}: {
    supabase: ServerClient;
    studentId: string;
    offeringId: string;
    taskId: string;
    document: unknown;
    expectedRevision: number;
}): Promise<NotebookPersistResult> {
    if (
        !uuidPattern.test(offeringId) ||
        !uuidPattern.test(taskId) ||
        !Number.isSafeInteger(expectedRevision) ||
        expectedRevision < 0
    ) {
        return { status: "invalid" };
    }

    const { data: templateData, error: templateError } = await supabase.rpc("get_task_content", {
        p_offering_id: offeringId,
        p_task_id: taskId,
    });
    const content = (Array.isArray(templateData) ? templateData[0] : templateData) as {
        notebook_template: unknown;
        environment_key: string | null;
    } | null;
    if (templateError || !content?.notebook_template || !content.environment_key) return { status: "unavailable" };

    const sanitized = sanitizeNotebook(document, content.notebook_template);
    if (!sanitized) return { status: "invalid" };
    const serialized = JSON.stringify(sanitized);
    if (new TextEncoder().encode(serialized).byteLength > 10 * 1024 * 1024) return { status: "invalid" };

    const { data: existing, error: readError } = await supabase
        .from("notebook_workspaces")
        .select("id, revision")
        .eq("student_id", studentId)
        .eq("offering_id", offeringId)
        .eq("task_id", taskId)
        .maybeSingle();
    if (readError) return { status: "failed" };

    if (!existing) {
        if (expectedRevision !== 0) return { status: "conflict" };
        const { data, error } = await supabase
            .from("notebook_workspaces")
            .insert({ student_id: studentId, offering_id: offeringId, task_id: taskId, document: sanitized, revision: 1 })
            .select("revision")
            .maybeSingle();
        if (error || !data) return { status: error?.code === "23505" ? "conflict" : "failed" };
        return { status: "saved", revision: data.revision, document: sanitized, environmentKey: content.environment_key };
    }

    if (existing.revision !== expectedRevision) return { status: "conflict" };
    const nextRevision = expectedRevision + 1;
    const { data, error } = await supabase
        .from("notebook_workspaces")
        .update({ document: sanitized, revision: nextRevision, updated_at: new Date().toISOString() })
        .eq("id", existing.id)
        .eq("revision", expectedRevision)
        .select("revision")
        .maybeSingle();
    if (error || !data) return { status: error?.code === "23505" ? "conflict" : "failed" };

    return { status: "saved", revision: data.revision, document: sanitized, environmentKey: content.environment_key };
}
