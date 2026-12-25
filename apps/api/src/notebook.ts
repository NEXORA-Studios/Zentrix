import type { NotebookCell, NotebookDocument } from "@zentrix/package-api_client/types";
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

function hasValidSource(source: unknown): source is string | string[] {
    return typeof source === "string" || (Array.isArray(source) && source.every((line) => typeof line === "string"));
}

function isEditableCell(cell: NotebookCell): boolean {
    const metadata = cell.metadata;
    const zentrix = isRecord(metadata.zentrix) ? metadata.zentrix : {};
    const tags = Array.isArray(metadata.tags) ? metadata.tags : [];
    return zentrix.editable === true || tags.includes("zentrix:answer");
}

const NEW_CELL_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const MAX_NOTEBOOK_CELLS = 100;

/**
 * Keep every locked template cell byte-for-byte equivalent in source and relative order.
 * Template answer cells may be edited, removed, and reordered; additional cells must be
 * explicitly marked editable and are normalized to a minimal editable metadata shape.
 */
export function sanitizeNotebook(candidate: unknown, template: unknown): NotebookDocument | null {
    const base = normalizeNotebook(template);
    if (
        !isRecord(candidate) ||
        !Array.isArray(candidate.cells) ||
        !candidate.cells.length ||
        candidate.cells.length > MAX_NOTEBOOK_CELLS
    )
        return null;
    if (base.cells.length > MAX_NOTEBOOK_CELLS) return null;

    const templateById = new Map(base.cells.map((cell) => [cell.id, cell]));
    if (templateById.size !== base.cells.length) return null;
    const lockedCells = base.cells.filter((cell) => !isEditableCell(cell));
    const seen = new Set<string>();
    const cells: NotebookCell[] = [];
    let lockedIndex = 0;

    for (const submitted of candidate.cells) {
        if (!isRecord(submitted) || typeof submitted.id !== "string" || seen.has(submitted.id)) return null;
        if (submitted.cell_type !== "code" && submitted.cell_type !== "markdown") return null;
        if (!hasValidSource(submitted.source)) return null;
        seen.add(submitted.id);

        const original = templateById.get(submitted.id);
        if (original && !isEditableCell(original)) {
            const expected = lockedCells[lockedIndex];
            if (
                !expected ||
                expected.id !== original.id ||
                submitted.cell_type !== original.cell_type ||
                sourceText(submitted.source) !== sourceText(original.source)
            ) {
                return null;
            }
            lockedIndex += 1;
            cells.push({ ...original });
            continue;
        }

        if (original) {
            if (submitted.cell_type !== original.cell_type) return null;
            cells.push({ ...original, source: sourceText(submitted.source), outputs: [], execution_count: null });
            continue;
        }

        if (!NEW_CELL_ID.test(submitted.id)) return null;
        const metadata = isRecord(submitted.metadata) ? submitted.metadata : {};
        if (!isEditableCell({ id: submitted.id, cell_type: submitted.cell_type, source: "", metadata })) return null;
        cells.push({
            id: submitted.id,
            cell_type: submitted.cell_type,
            metadata: { zentrix: { editable: true } },
            source: sourceText(submitted.source),
            outputs: [],
            execution_count: null,
        });
    }

    if (lockedIndex !== lockedCells.length) return null;
    return { ...base, cells };
}

export type NotebookPersistResult =
    | { status: "saved"; revision: number; document: NotebookDocument; environmentKey: string }
    | { status: "conflict" | "unavailable" | "invalid" | "failed" };

// Demo fixtures use non-RFC version/variant nibbles; the database uuid type is the authority.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
