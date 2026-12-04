"use client";

import { type NotebookDocument } from "@/lib/notebook";

// type SaveStatus = "saved" | "saving" | "failed" | "conflict";

// const NEWLINE = String.fromCharCode(10);

// function sourceText(source: string | string[]) {
//     return Array.isArray(source) ? source.join("") : source;
// }

export function NotebookEditor({
    offeringId,
    taskId,
    taskSlug,
    initialDocument,
    initialRevision,
    executionAvailable,
    hasPendingSubmission,
}: {
    offeringId: string;
    taskId: string;
    taskSlug: string;
    initialDocument: NotebookDocument;
    initialRevision: number;
    executionAvailable: boolean;
    hasPendingSubmission: boolean;
}) {
    // UI 代码已整体注释，暂时只返回空片段；恢复 UI 时取消下方注释即可。
    return <></>;
    // ===== 以下为原始 UI 实现（整体注释） =====
    //     const t = useTranslations("task");
    //     const [document, setDocument] = useState(initialDocument);
    //     const [status, setStatus] = useState<SaveStatus>("saved");
    //     const [revisionValue, setRevisionValue] = useState(initialRevision);
    //     const [submission, submitAction, submitting] = useActionState(submitNotebookAction, {});
    //     const [runStatus, setRunStatus] = useState<RunStatus["status"] | "idle" | "unavailable">("idle");
    //     const [runOutputs, setRunOutputs] = useState<RunOutput[]>([]);
    //     const [runReason, setRunReason] = useState<string | null>(null);
    //     const [startingRun, setStartingRun] = useState(false);
    //     const runTimer = useRef<number | null>(null);
    //     const router = useRouter();
    //     const [forceSave, setForceSave] = useState(0);
    //     const revision = useRef(initialRevision);
    //     const lastSaved = useRef(JSON.stringify(initialDocument));
    //     const currentDocument = useRef(document);
    //     const saving = useRef(false);
    //     currentDocument.current = document;
    //
    //     useEffect(() => {
    //         return () => {
    //             if (runTimer.current !== null) window.clearInterval(runTimer.current);
    //         };
    //     }, []);
    //
    //     const pollRun = useCallback((runId: string) => {
    //         if (runTimer.current !== null) window.clearInterval(runTimer.current);
    //         runTimer.current = window.setInterval(async () => {
    //             const next = await readRunStatusAction(runId);
    //             if (next.status === "queued" || next.status === "running" || next.status === "unknown") {
    //                 setRunStatus(next.status === "unknown" ? "system_failure" : next.status);
    //                 if (next.status === "unknown" && runTimer.current !== null) window.clearInterval(runTimer.current);
    //                 return;
    //             }
    //             if (runTimer.current !== null) window.clearInterval(runTimer.current);
    //             if (next.status === "completed" || next.status === "failed") {
    //                 setRunOutputs(next.outputs);
    //                 setRunStatus(next.status);
    //                 return;
    //             }
    //             setRunReason(next.reason);
    //             setRunStatus(next.status);
    //         }, 1200);
    //     }, []);
    //
    //     const startRun = useCallback(async () => {
    //         if (runTimer.current !== null) window.clearInterval(runTimer.current);
    //         setStartingRun(true);
    //         setRunOutputs([]);
    //         setRunReason(null);
    //         setRunStatus("queued");
    //         try {
    //             const payload = new FormData();
    //             payload.set("offeringId", offeringId);
    //             payload.set("taskId", taskId);
    //             payload.set("revision", String(revisionValue));
    //             payload.set("document", JSON.stringify(currentDocument.current));
    //             payload.set("cellIndex", "");
    //             const result = await requestRunAction({}, payload);
    //             if (result.status === "queued" && result.runId) {
    //                 if (typeof result.revision === "number") {
    //                     revision.current = result.revision;
    //                     setRevisionValue(result.revision);
    //                     lastSaved.current = JSON.stringify(currentDocument.current);
    //                     setForceSave((value) => value + 1);
    //                 }
    //                 pollRun(result.runId);
    //             } else {
    //                 setRunStatus(result.status === "unavailable" ? "unavailable" : "system_failure");
    //             }
    //         } catch {
    //             setRunStatus("system_failure");
    //         } finally {
    //             setStartingRun(false);
    //         }
    //     }, [offeringId, pollRun, revisionValue, taskId]);
    //
    //     useEffect(() => {
    //         if (!hasPendingSubmission) return;
    //         const interval = window.setInterval(() => router.refresh(), 3000);
    //         return () => window.clearInterval(interval);
    //     }, [hasPendingSubmission, router]);
    //
    //     useEffect(() => {
    //         if (status !== "conflict" || initialRevision === revision.current) return;
    //         setDocument(initialDocument);
    //         revision.current = initialRevision;
    //         setRevisionValue(initialRevision);
    //         lastSaved.current = JSON.stringify(initialDocument);
    //         setStatus("saved");
    //     }, [initialDocument, initialRevision, status]);
    //
    //     const save = useCallback(async () => {
    //         if (saving.current) return;
    //         const snapshot = currentDocument.current;
    //         const serialized = JSON.stringify(snapshot);
    //         if (serialized === lastSaved.current) return;
    //
    //         saving.current = true;
    //         setStatus("saving");
    //         let saveSucceeded = false;
    //         try {
    //             const result = await saveNotebookAction(offeringId, taskId, snapshot, revision.current);
    //             if (result.status === "saved") {
    //                 revision.current = result.revision;
    //                 setRevisionValue(result.revision);
    //                 lastSaved.current = serialized;
    //                 setStatus("saved");
    //                 saveSucceeded = true;
    //             } else {
    //                 setStatus(result.status === "conflict" ? "conflict" : "failed");
    //             }
    //         } catch {
    //             setStatus("failed");
    //         } finally {
    //             saving.current = false;
    //         }
    //
    //         if (saveSucceeded && JSON.stringify(currentDocument.current) !== lastSaved.current) {
    //             setForceSave((value) => value + 1);
    //         }
    //     }, [offeringId, taskId]);
    //
    //     const serializedDocument = JSON.stringify(document);
    //     useEffect(() => {
    //         if (serializedDocument === lastSaved.current) return;
    //         const timer = window.setTimeout(() => void save(), 700);
    //         return () => window.clearTimeout(timer);
    //     }, [serializedDocument, forceSave, save]);
    //
    //     function updateCell(index: number, source: string) {
    //         setDocument((current) => ({
    //             ...current,
    //             cells: current.cells.map((cell, cellIndex) => (cellIndex === index ? { ...cell, source } : cell)),
    //         }));
    //         setStatus("saving");
    //     }
    //
    //     return (
    //         <section aria-labelledby="notebook-heading" className="flex flex-col gap-4">
    //             <div className="flex flex-wrap items-center justify-between gap-3">
    //                 <div className="flex items-center gap-3">
    //                     <h2 className="text-base font-semibold" id="notebook-heading">
    //                         {t("workspace")}
    //                     </h2>
    //                     <Badge
    //                         variant={status === "failed" || status === "conflict" ? "destructive" : "secondary"}
    //                         role="status"
    //                         aria-live="polite">
    //                         {status === "saving" ? (
    //                             <Spinner data-icon="inline-start" aria-hidden="true" className="motion-reduce:animate-none" />
    //                         ) : null}
    //                         {status === "saved" ? <Check aria-hidden="true" className="size-3.5 text-primary" /> : null}
    //                         {status === "failed" ? <AlertCircle aria-hidden="true" className="size-3.5 text-destructive" /> : null}
    //                         {status === "conflict" ? (
    //                             <AlertCircle aria-hidden="true" className="size-3.5 text-destructive" />
    //                         ) : null}
    //                         {status === "saving"
    //                             ? t("saving")
    //                             : status === "saved"
    //                               ? t("saved")
    //                               : status === "conflict"
    //                                 ? t("conflict")
    //                                 : t("saveFailed")}
    //                     </Badge>
    //                 </div>
    //                 <div className="flex flex-wrap items-center gap-2">
    //                     {status === "conflict" ? (
    //                         <Button variant="destructive" className="min-h-10" onClick={() => router.refresh()} type="button">
    //                             <RefreshCw aria-hidden="true" data-icon="inline-start" />
    //                             {t("refreshDraft")}
    //                         </Button>
    //                     ) : null}
    //                     <Button variant="outline" className="min-h-11" onClick={() => void save()} type="button">
    //                         <Save aria-hidden="true" data-icon="inline-start" />
    //                         {t("save")}
    //                     </Button>
    //                     <form action={submitAction}>
    //                         <input name="offeringId" type="hidden" value={offeringId} />
    //                         <input name="taskId" type="hidden" value={taskId} />
    //                         <input name="taskSlug" type="hidden" value={taskSlug} />
    //                         <input name="revision" type="hidden" value={revisionValue} />
    //                         <input name="document" type="hidden" value={serializedDocument} />
    //                         <Button
    //                             className="min-h-11"
    //                             disabled={
    //                                 submitting ||
    //                                 hasPendingSubmission ||
    //                                 !executionAvailable ||
    //                                 status === "saving" ||
    //                                 serializedDocument !== lastSaved.current
    //                             }
    //                             type="submit">
    //                             {submitting ? (
    //                                 <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                             ) : (
    //                                 <Save aria-hidden="true" data-icon="inline-start" />
    //                             )}
    //                             {submitting ? t("submitting") : t("submit")}
    //                         </Button>
    //                     </form>
    //                     <Button
    //                         aria-describedby="notebook-run-status"
    //                         className="min-h-11"
    //                         disabled={!executionAvailable || startingRun}
    //                         onClick={() => void startRun()}
    //                         type="button">
    //                         {startingRun ? (
    //                             <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
    //                         ) : (
    //                             <Play aria-hidden="true" data-icon="inline-start" />
    //                         )}
    //                         {t("run")}
    //                     </Button>
    //                 </div>
    //             </div>
    //             {hasPendingSubmission && submission.status !== "queued" && submission.status !== "pending" ? (
    //                 <Alert role="status" aria-live="polite">
    //                     <AlertDescription>{t("submissionPending")}</AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {submission.status === "queued" ? (
    //                 <Alert role="status" aria-live="polite">
    //                     <AlertDescription>{t("submissionQueued")}</AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {submission.status === "pending" ? (
    //                 <Alert role="status" aria-live="polite">
    //                     <AlertDescription>{t("submissionPending")}</AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {submission.status === "unavailable" || !executionAvailable ? (
    //                 <Alert role="status" aria-live="polite">
    //                     <AlertDescription>{t("executionUnavailable")}</AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {submission.status === "error" ? (
    //                 <Alert variant="destructive" role="alert">
    //                     <AlertDescription>{t("submissionError")}</AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {runStatus === "queued" || runStatus === "running" ? (
    //                 <Alert role="status" aria-live="polite">
    //                     <AlertDescription>{runStatus === "queued" ? t("runQueued") : t("runRunning")}</AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {runStatus === "failed" ? (
    //                 <Alert role="status" aria-live="polite">
    //                     <AlertDescription>{t("runFailed")}</AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {runStatus === "timeout" || runStatus === "resource_limit" ? (
    //                 <Alert role="status" aria-live="polite">
    //                     <AlertDescription>
    //                         {t("runLimited")}
    //                         {runReason ? ` (${runReason})` : ""}
    //                     </AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {runStatus === "unavailable" ? (
    //                 <Alert role="status" aria-live="polite">
    //                     <AlertDescription>{t("executionUnavailable")}</AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             {runStatus === "system_failure" ? (
    //                 <Alert variant="destructive" role="alert">
    //                     <AlertDescription>{t("runPlatformError")}</AlertDescription>
    //                 </Alert>
    //             ) : null}
    //             <p className="text-sm leading-6 text-muted-foreground" id="notebook-run-status">
    //                 {t("opening")}
    //             </p>
    //             <div className="flex flex-col gap-4">
    //                 {document.cells.map((cell, index) => {
    //                     const editable = isEditableCell(cell);
    //                     const source = sourceText(cell.source);
    //                     return (
    //                         <Card key={cell.id}>
    //                             <CardHeader>
    //                                 <CardTitle className="flex items-center justify-between">
    //                                     <span>{cell.cell_type === "code" ? t("codeCell") : t("markdownCell")}</span>
    //                                     <span>{editable ? "" : t("readOnly")}</span>
    //                                 </CardTitle>
    //                             </CardHeader>
    //                             <CardContent>
    //                                 {editable ? (
    //                                     <Field>
    //                                         <FieldLabel className="sr-only" htmlFor={`notebook-cell-${cell.id}`}>
    //                                             {cell.cell_type === "code"
    //                                                 ? `${t("codeCell")} ${index + 1}`
    //                                                 : `${t("markdownCell")} ${index + 1}`}
    //                                         </FieldLabel>
    //                                         <Textarea
    //                                             className="min-h-40 w-full resize-y font-mono"
    //                                             id={`notebook-cell-${cell.id}`}
    //                                             onChange={(event) => updateCell(index, event.target.value)}
    //                                             spellCheck={cell.cell_type === "markdown"}
    //                                             value={source}
    //                                         />
    //                                     </Field>
    //                                 ) : cell.cell_type === "markdown" ? (
    //                                     <div className="p-4">
    //                                         <MarkdownContent source={source} />
    //                                     </div>
    //                                 ) : (
    //                                     <CodeBlock>
    //                                         <CodeBlockContent>{source}</CodeBlockContent>
    //                                     </CodeBlock>
    //                                 )}
    //                                 {(() => {
    //                                     const output = runOutputs.find((item) => item.index === index);
    //                                     if (!output) return null;
    //                                     const text = [output.stdout, output.stderr].filter(Boolean).join(NEWLINE);
    //                                     return (
    //                                         <div className="border-t border-border px-4 py-3">
    //                                             <p className="mb-2 text-xs font-medium text-muted-foreground">
    //                                                 {t("runOutput")}
    //                                                 {output.failed ? ` · ${t("runFailed")}` : ""}
    //                                             </p>
    //                                             <CodeBlock>
    //                                                 <CodeBlockContent>{text || "(no output)"}</CodeBlockContent>
    //                                             </CodeBlock>
    //                                         </div>
    //                                     );
    //                                 })()}
    //                             </CardContent>
    //                         </Card>
    //                     );
    //                 })}
    //             </div>
    //         </section>
    //     );
    // ===== 原始 UI 实现结束 =====
}
