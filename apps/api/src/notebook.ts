import type { NotebookCell, NotebookDocument } from "@zentrix/api-client/types";
import type { SupabaseClient } from "@supabase/supabase-js";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sourceText(source: unknown): string {
    if (typeof source === "string") return source;
    if (Array.isArray(source) && source.every((line) => typeof line === "string")) return source.join("");
    return "";
}

export function emptyNotebook(): NotebookDocument {
    return {
        cells: [
            {
                id: "answer-1",
                cell_type: "code",
                metadata: { zentrix: { editable: true } },
                source: "",
                outputs: [],
                execution_count: null,
            },
        ],
        metadata: { kernelspec: { display_name: "Python 3", language: "python", name: "python3" } },
        nbformat: 4,
        nbformat_minor: 5,
    };
}

export function normalizeNotebook(value: unknown): NotebookDocument {
    if (!isRecord(value) || !Array.isArray(value.cells)) return emptyNotebook();
    const cells = value.cells.flatMap((candidate, index): NotebookCell[] => {
        if (!isRecord(candidate)) return [];
        const cellType = candidate.cell_type === "markdown" ? "markdown" : candidate.cell_type === "code" ? "code" : null;
        if (!cellType) return [];
        const metadata = isRecord(candidate.metadata) ? candidate.metadata : {};
        return [
            {
                ...candidate,
                id: typeof candidate.id === "string" ? candidate.id : `cell-${index + 1}`,
                cell_type: cellType,
                metadata,
                source: sourceText(candidate.source),
                outputs: Array.isArray(candidate.outputs) ? candidate.outputs : [],
                execution_count: typeof candidate.execution_count === "number" ? candidate.execution_count : null,
            } as NotebookCell,
        ];
    });
    if (!cells.length) return emptyNotebook();

    return {
        ...value,
        cells,
        metadata: isRecord(value.metadata) ? value.metadata : {},
        nbformat: typeof value.nbformat === "number" ? value.nbformat : 4,
        nbformat_minor: typeof value.nbformat_minor === "number" ? value.nbformat_minor : 5,
    } as NotebookDocument;
}

function isEditableCell(cell: NotebookCell): boolean {
    const metadata = cell.metadata;
    const zentrix = isRecord(metadata.zentrix) ? metadata.zentrix : {};
    const tags = Array.isArray(metadata.tags) ? metadata.tags : [];
    return zentrix.editable === true || tags.includes("zentrix:answer");
}

/** 只允许提交模板里标记为可编辑的单元；其余单元一律用模板原文覆盖。 */
export function sanitizeNotebook(candidate: unknown, template: unknown): NotebookDocument | null {
    const base = normalizeNotebook(template);
    if (!isRecord(candidate) || !Array.isArray(candidate.cells) || candidate.cells.length !== base.cells.length) return null;

    const cells: NotebookCell[] = [];
    for (const [index, original] of base.cells.entries()) {
        const submitted = candidate.cells[index];
        if (!isRecord(submitted) || submitted.id !== original.id || submitted.cell_type !== original.cell_type) return null;

        const editable = isEditableCell(original);
        const source = editable ? sourceText(submitted.source) : sourceText(original.source);
        cells.push({
            ...original,
            source,
            outputs: editable ? [] : (original.outputs ?? []),
            execution_count: editable ? null : (original.execution_count ?? null),
        });
    }

    return { ...base, cells };
}

export type NotebookPersistResult =
    | { status: "saved"; revision: number; document: NotebookDocument; environmentKey: string }
    | { status: "conflict" | "unavailable" | "invalid" | "failed" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** 保存草稿：revision 乐观锁 + 按模板净化。全部使用用户身份客户端（RLS）。 */
export async function persistNotebook({
    supabase,
    studentId,
    offeringId,
    taskId,
    document,
    expectedRevision,
}: {
    supabase: SupabaseClient;
    studentId: string;
    offeringId: string;
    taskId: string;
    document: unknown;
    expectedRevision: number;
}): Promise<NotebookPersistResult> {
    if (!UUID.test(offeringId) || !UUID.test(taskId) || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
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
        return {
            status: "saved",
            revision: (data as { revision: number }).revision,
            document: sanitized,
            environmentKey: content.environment_key,
        };
    }

    const current = existing as { id: string; revision: number };
    if (current.revision !== expectedRevision) return { status: "conflict" };
    const nextRevision = expectedRevision + 1;
    const { data, error } = await supabase
        .from("notebook_workspaces")
        .update({ document: sanitized, revision: nextRevision, updated_at: new Date().toISOString() })
        .eq("id", current.id)
        .eq("revision", expectedRevision)
        .select("revision")
        .maybeSingle();
    if (error || !data) return { status: error?.code === "23505" ? "conflict" : "failed" };

    return {
        status: "saved",
        revision: (data as { revision: number }).revision,
        document: sanitized,
        environmentKey: content.environment_key,
    };
}
