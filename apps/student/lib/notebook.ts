export type NotebookCell = {
    id: string;
    cell_type: "code" | "markdown";
    metadata: Record<string, unknown>;
    source: string | string[];
    outputs?: unknown[];
    execution_count?: number | null;
};

export type NotebookDocument = {
    cells: NotebookCell[];
    metadata: Record<string, unknown>;
    nbformat: number;
    nbformat_minor: number;
    [key: string]: unknown;
};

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

export function isEditableCell(cell: NotebookCell): boolean {
    const metadata = cell.metadata;
    const zentrix = isRecord(metadata.zentrix) ? metadata.zentrix : {};
    const tags = Array.isArray(metadata.tags) ? metadata.tags : [];
    return zentrix.editable === true || tags.includes("zentrix:answer");
}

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
