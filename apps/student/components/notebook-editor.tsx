"use client";

import { Badge } from "@zentrix/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { CodeBlock, CodeBlockContent } from "@zentrix/ui/components/code-block";
import { FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Textarea } from "@zentrix/ui/components/textarea";
import { AlertCircle, Check, Play, RefreshCw, Save } from "lucide-react";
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
                    <Badge
                        variant={status === "failed" || status === "conflict" ? "destructive" : "secondary"}
                        role="status"
                        aria-live="polite">
                        {status === "saving" ? (
                            <Spinner data-icon="inline-start" aria-hidden="true" className="motion-reduce:animate-none" />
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
                    </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {status === "conflict" ? (
                        <Button variant="destructive" className="min-h-10" onClick={() => router.refresh()} type="button">
                            <RefreshCw aria-hidden="true" data-icon="inline-start" />
                            {copy.refreshDraft}
                        </Button>
                    ) : null}
                    <Button variant="outline" className="min-h-11" onClick={() => void save()} type="button">
                        <Save aria-hidden="true" data-icon="inline-start" />
                        {copy.save}
                    </Button>
                    <form action={submitAction}>
                        <input name="offeringId" type="hidden" value={offeringId} />
                        <input name="taskId" type="hidden" value={taskId} />
                        <input name="taskSlug" type="hidden" value={taskSlug} />
                        <input name="revision" type="hidden" value={revisionValue} />
                        <input name="document" type="hidden" value={serializedDocument} />
                        <Button
                            className="min-h-11"
                            disabled={
                                submitting ||
                                hasPendingSubmission ||
                                !executionAvailable ||
                                status === "saving" ||
                                serializedDocument !== lastSaved.current
                            }
                            type="submit">
                            {submitting ? (
                                <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                            ) : (
                                <Save aria-hidden="true" data-icon="inline-start" />
                            )}
                            {submitting ? copy.submitting : copy.submit}
                        </Button>
                    </form>
                    <Button aria-describedby="notebook-run-status" className="min-h-11" disabled type="button">
                        <Play aria-hidden="true" data-icon="inline-start" />
                        {copy.run}
                    </Button>
                </div>
            </div>
            {hasPendingSubmission && submission.status !== "queued" && submission.status !== "pending" ? (
                <Alert role="status" aria-live="polite">
                    <AlertDescription>{copy.submissionPending}</AlertDescription>
                </Alert>
            ) : null}
            {submission.status === "queued" ? (
                <Alert role="status" aria-live="polite">
                    <AlertDescription>{copy.submissionQueued}</AlertDescription>
                </Alert>
            ) : null}
            {submission.status === "pending" ? (
                <Alert role="status" aria-live="polite">
                    <AlertDescription>{copy.submissionPending}</AlertDescription>
                </Alert>
            ) : null}
            {submission.status === "unavailable" || !executionAvailable ? (
                <Alert role="status" aria-live="polite">
                    <AlertDescription>{copy.executionUnavailable}</AlertDescription>
                </Alert>
            ) : null}
            {submission.status === "error" ? (
                <Alert variant="destructive" role="alert">
                    <AlertDescription>{copy.submissionError}</AlertDescription>
                </Alert>
            ) : null}
            <p className="text-sm leading-6 text-muted-foreground" id="notebook-run-status">
                {copy.opening}
            </p>
            <div className="flex flex-col gap-4">
                {document.cells.map((cell, index) => {
                    const editable = isEditableCell(cell);
                    const source = sourceText(cell.source);
                    return (
                        <Card key={cell.id}>
                            <CardHeader>
                                <CardTitle className="flex items-center justify-between">
                                    <span>{cell.cell_type === "code" ? copy.codeCell : copy.markdownCell}</span>
                                    <span>{editable ? "" : copy.readOnly}</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {editable ? (
                                    <FieldLabel className="block w-full">
                                        <span className="sr-only">
                                            {cell.cell_type === "code"
                                                ? `${copy.codeCell} ${index + 1}`
                                                : `${copy.markdownCell} ${index + 1}`}
                                        </span>
                                        <Textarea
                                            className="min-h-40 w-full resize-y font-mono"
                                            onChange={(event) => updateCell(index, event.target.value)}
                                            spellCheck={cell.cell_type === "markdown"}
                                            value={source}
                                        />
                                    </FieldLabel>
                                ) : cell.cell_type === "markdown" ? (
                                    <div className="p-4">
                                        <MarkdownContent source={source} />
                                    </div>
                                ) : (
                                    <CodeBlock>
                                        <CodeBlockContent>{source}</CodeBlockContent>
                                    </CodeBlock>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
        </section>
    );
}
