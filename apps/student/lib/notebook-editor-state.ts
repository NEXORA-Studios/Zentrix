import type { NotebookCell, NotebookDocument, RunOutput } from "@zentrix/package-api_client/types";

export type SaveState = "saved" | "dirty" | "saving" | "failed" | "conflict";

export function draftStateAfterEdit(current: SaveState, matchesSaved: boolean): SaveState {
    if (current === "saving" || current === "failed" || current === "conflict") return current;
    return matchesSaved ? "saved" : "dirty";
}

export function acknowledgeNotebookPersistence(result: { revision?: number }, snapshot: string, current: string) {
    if (typeof result.revision !== "number") return;
    return {
        revision: result.revision,
        saved: snapshot,
        state: current === snapshot ? ("saved" as const) : ("dirty" as const),
    };
}

// Persistence normalizes source representation and strips editable cell runtime output.
export function matchesNotebookDraft(saved: NotebookDocument, snapshot: NotebookDocument) {
    return (
        saved.cells.length === snapshot.cells.length &&
        saved.cells.every((cell, index) => {
            const candidate = snapshot.cells[index];
            return (
                candidate &&
                cell.id === candidate.id &&
                cell.cell_type === candidate.cell_type &&
                (typeof cell.source === "string" ? cell.source : cell.source.join("")) ===
                    (typeof candidate.source === "string" ? candidate.source : candidate.source.join(""))
            );
        })
    );
}

export function resolveRunOutputs(cells: readonly Pick<NotebookCell, "id" | "cell_type">[], outputs: RunOutput[]) {
    const byId = new Map<string, RunOutput>();
    for (const output of outputs) {
        const cell = cells[output.index];
        if (cell?.cell_type === "code") byId.set(cell.id, output);
    }
    return byId;
}

export function updateRunCounts(
    previous: ReadonlyMap<string, number>,
    cells: readonly NotebookCell[],
    outputs: ReadonlyMap<string, RunOutput>
) {
    const next = new Map(previous);
    for (const cell of cells) {
        if (outputs.has(cell.id)) next.set(cell.id, (next.get(cell.id) ?? cell.execution_count ?? 0) + 1);
    }
    return next;
}
