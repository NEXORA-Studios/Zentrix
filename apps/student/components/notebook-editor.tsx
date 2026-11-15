"use client";

import { AlertCircle, Check, LoaderCircle, Play, RefreshCw, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { saveNotebookAction } from "@/app/actions/notebook";
import { submitNotebookAction } from "@/app/actions/submission";
import { isEditableCell, type NotebookDocument } from "@/lib/notebook";
import { MarkdownContent } from "@/components/markdown-content";

type SaveStatus = "saved" | "saving" | "failed" | "conflict";

type Copy = {
    workspace: string;
    codeCell: string;
    markdownCell: string;
    readOnly: string;
    save: string;
    saving: string;
    saved: string;
    saveFailed: string;
    conflict: string;
    opening: string;
    run: string;
    submit: string;
    submitting: string;
    submissionQueued: string;
    submissionPending: string;
    submissionError: string;
    executionUnavailable: string;
    refreshDraft: string;
};

function sourceText(source: string | string[]) {
    return Array.isArray(source) ? source.join("") : source;
}

export function NotebookEditor({
    offeringId,
    taskId,
    taskSlug,
    initialDocument,
    initialRevision,
    executionAvailable,
    hasPendingSubmission,
    copy,
}: {
    offeringId: string;
    taskId: string;
    taskSlug: string;
    initialDocument: NotebookDocument;
    initialRevision: number;
    executionAvailable: boolean;
    hasPendingSubmission: boolean;
    copy: Copy;
}) {
    const [document, setDocument] = useState(initialDocument);
    const [status, setStatus] = useState<SaveStatus>("saved");
    const [revisionValue, setRevisionValue] = useState(initialRevision);
    const [submission, submitAction, submitting] = useActionState(submitNotebookAction, {});
    const router = useRouter();
    const [forceSave, setForceSave] = useState(0);
    const revision = useRef(initialRevision);
    const lastSaved = useRef(JSON.stringify(initialDocument));
    const currentDocument = useRef(document);
    const saving = useRef(false);
    currentDocument.current = document;

    useEffect(() => {
        if (!hasPendingSubmission) return;
        const interval = window.setInterval(() => router.refresh(), 3000);
        return () => window.clearInterval(interval);
    }, [hasPendingSubmission, router]);

    useEffect(() => {
        if (status !== "conflict" || initialRevision === revision.current) return;
        setDocument(initialDocument);
        revision.current = initialRevision;
        setRevisionValue(initialRevision);
        lastSaved.current = JSON.stringify(initialDocument);
        setStatus("saved");
    }, [initialDocument, initialRevision, status]);

    const save = useCallback(async () => {
        if (saving.current) return;
        const snapshot = currentDocument.current;
        const serialized = JSON.stringify(snapshot);
        if (serialized === lastSaved.current) return;

        saving.current = true;
        setStatus("saving");
        let saveSucceeded = false;
        try {
            const result = await saveNotebookAction(offeringId, taskId, snapshot, revision.current);
            if (result.status === "saved") {
                revision.current = result.revision;
                setRevisionValue(result.revision);
                lastSaved.current = serialized;
                setStatus("saved");
                saveSucceeded = true;
            } else {
                setStatus(result.status === "conflict" ? "conflict" : "failed");
            }
        } catch {
            setStatus("failed");
        } finally {
            saving.current = false;
        }

        if (saveSucceeded && JSON.stringify(currentDocument.current) !== lastSaved.current) {
            setForceSave((value) => value + 1);
        }
    }, [offeringId, taskId]);

    const serializedDocument = JSON.stringify(document);
    useEffect(() => {
        if (serializedDocument === lastSaved.current) return;
        const timer = window.setTimeout(() => void save(), 700);
        return () => window.clearTimeout(timer);
    }, [serializedDocument, forceSave, save]);

    function updateCell(index: number, source: string) {
        setDocument((current) => ({
            ...current,
            cells: current.cells.map((cell, cellIndex) => (cellIndex === index ? { ...cell, source } : cell)),
        }));
        setStatus("saving");
    }

    return (
        <section aria-labelledby="notebook-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <h2 className="text-base font-semibold" id="notebook-heading">
                        {copy.workspace}
                    </h2>
                    <span
                        aria-live="polite"
                        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                        role="status">
                        {status === "saving" ? (
                            <LoaderCircle aria-hidden="true" className="size-3.5 motion-reduce:animate-none" />
                        ) : null}
                        {status === "saved" ? <Check aria-hidden="true" className="size-3.5 text-primary" /> : null}
                        {status === "failed" ? <AlertCircle aria-hidden="true" className="size-3.5 text-destructive" /> : null}
                        {status === "conflict" ? (
                            <AlertCircle aria-hidden="true" className="size-3.5 text-destructive" />
                        ) : null}
                        {status === "saving"
                            ? copy.saving
                            : status === "saved"
                              ? copy.saved
                              : status === "conflict"
                                ? copy.conflict
                                : copy.saveFailed}
                    </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {status === "conflict" ? (
                        <button
                            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-destructive/40 px-3 text-sm font-medium text-destructive hover:bg-destructive/5"
                            onClick={() => router.refresh()}
                            type="button">
                            <RefreshCw aria-hidden="true" className="size-4" />
                            {copy.refreshDraft}
                        </button>
                    ) : null}
                    <button
                        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        onClick={() => void save()}
                        type="button">
                        <Save aria-hidden="true" className="size-4" />
                        {copy.save}
                    </button>
                    <form action={submitAction}>
                        <input name="offeringId" type="hidden" value={offeringId} />
                        <input name="taskId" type="hidden" value={taskId} />
                        <input name="taskSlug" type="hidden" value={taskSlug} />
                        <input name="revision" type="hidden" value={revisionValue} />
                        <input name="document" type="hidden" value={serializedDocument} />
                        <button
                            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
                            disabled={
                                submitting ||
                                hasPendingSubmission ||
                                !executionAvailable ||
                                status === "saving" ||
                                serializedDocument !== lastSaved.current
                            }
                            type="submit">
                            {submitting ? (
                                <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                            ) : (
                                <Save aria-hidden="true" className="size-4" />
                            )}
                            {submitting ? copy.submitting : copy.submit}
                        </button>
                    </form>
                    <button
                        aria-describedby="notebook-run-status"
                        className="inline-flex min-h-11 cursor-not-allowed items-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground opacity-60"
                        disabled
                        type="button">
                        <Play aria-hidden="true" className="size-4" />
                        {copy.run}
                    </button>
                </div>
            </div>
            {hasPendingSubmission && submission.status !== "queued" && submission.status !== "pending" ? (
                <p aria-live="polite" className="text-sm text-muted-foreground" role="status">
                    {copy.submissionPending}
                </p>
            ) : null}
            {submission.status === "queued" ? (
                <p aria-live="polite" className="text-sm text-primary" role="status">
                    {copy.submissionQueued}
                </p>
            ) : null}
            {submission.status === "pending" ? (
                <p aria-live="polite" className="text-sm text-muted-foreground" role="status">
                    {copy.submissionPending}
                </p>
            ) : null}
            {submission.status === "unavailable" || !executionAvailable ? (
                <p className="text-sm text-muted-foreground" role="status">
                    {copy.executionUnavailable}
                </p>
            ) : null}
            {submission.status === "error" ? (
                <p className="text-sm text-destructive" role="alert">
                    {copy.submissionError}
                </p>
            ) : null}
            <p className="text-sm leading-6 text-muted-foreground" id="notebook-run-status">
                {copy.opening}
            </p>
            <div className="flex flex-col gap-4">
                {document.cells.map((cell, index) => {
                    const editable = isEditableCell(cell);
                    const source = sourceText(cell.source);
                    return (
                        <section className="overflow-hidden rounded-md border border-border bg-card" key={cell.id}>
                            <div className="flex min-h-9 items-center justify-between border-b border-border bg-muted/60 px-3 text-xs text-muted-foreground">
                                <span>{cell.cell_type === "code" ? copy.codeCell : copy.markdownCell}</span>
                                <span>{editable ? "" : copy.readOnly}</span>
                            </div>
                            {editable ? (
                                <label className="block">
                                    <span className="sr-only">
                                        {cell.cell_type === "code"
                                            ? `${copy.codeCell} ${index + 1}`
                                            : `${copy.markdownCell} ${index + 1}`}
                                    </span>
                                    <textarea
                                        className="min-h-40 w-full resize-y bg-transparent p-4 font-mono text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                                        onChange={(event) => updateCell(index, event.target.value)}
                                        spellCheck={cell.cell_type === "markdown"}
                                        value={source}
                                    />
                                </label>
                            ) : cell.cell_type === "markdown" ? (
                                <div className="p-4">
                                    <MarkdownContent source={source} />
                                </div>
                            ) : (
                                <pre className="overflow-x-auto p-4 font-mono text-sm leading-6">{source}</pre>
                            )}
                        </section>
                    );
                })}
            </div>
        </section>
    );
}
