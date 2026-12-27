"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowDown, ArrowUp, Check, Play, RefreshCw, Save, Trash2 } from "lucide-react";

import type {
    NotebookDocument,
    NotebookCell,
    RunOutput,
    RunStatus as ApiRunStatus,
    SubmitNotebookResult,
} from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { toast } from "@zentrix/package-shadcn_ui/components/toast";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { CellContainer } from "@zentrix/package-nteract/components/cell/CellContainer";
import { ExecutionCount } from "@zentrix/package-nteract/components/cell/ExecutionCount";
import { PlayButton } from "@zentrix/package-nteract/components/cell/PlayButton";
import { CodeMirrorEditor } from "@zentrix/package-nteract/components/editor/codemirror-editor";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";
import { MarkdownContent } from "@/components/markdown-content";
import { readRunStatusAction, requestRunAction } from "@/app/actions/run";
import { saveNotebookAction } from "@/app/actions/notebook";
import { reloadNotebookAction } from "@/app/actions/reload-notebook";
import { submitNotebookAction } from "@/app/actions/submission";

type SaveState = "saved" | "dirty" | "saving" | "failed" | "conflict";
type RunState = ApiRunStatus["status"] | "idle" | "unavailable";

function sourceText(source: string | string[]) {
    return Array.isArray(source) ? source.join("") : source;
}

function canEdit(cell: NotebookCell) {
    const metadata = cell.metadata;
    const zentrix =
        metadata.zentrix && typeof metadata.zentrix === "object" ? (metadata.zentrix as Record<string, unknown>) : {};
    const tags = Array.isArray(metadata.tags) ? metadata.tags : [];
    return zentrix.editable === true || tags.includes("zentrix:answer");
}

function NotebookCellActions({
    index,
    count,
    editable,
    disabled,
    onMove,
    onRemove,
}: {
    index: number;
    count: number;
    editable: boolean;
    disabled: boolean;
    onMove: (offset: -1 | 1) => void;
    onRemove: () => void;
}) {
    if (!editable) return null;

    return (
        <div className="flex flex-col items-center gap-0.5">
            <Button
                aria-label={`将单元 ${index + 1} 上移`}
                className="size-11 lg:size-7"
                disabled={disabled || index === 0}
                onClick={() => onMove(-1)}
                size="icon"
                title="上移单元"
                type="button"
                variant="ghost">
                <ArrowUp aria-hidden="true" />
            </Button>
            <Button
                aria-label={`将单元 ${index + 1} 下移`}
                className="size-11 lg:size-7"
                disabled={disabled || index === count - 1}
                onClick={() => onMove(1)}
                size="icon"
                title="下移单元"
                type="button"
                variant="ghost">
                <ArrowDown aria-hidden="true" />
            </Button>
            <Button
                aria-label={`删除单元 ${index + 1}`}
                className="size-11 lg:size-7"
                disabled={disabled || count <= 1}
                onClick={onRemove}
                size="icon"
                title="删除单元"
                type="button"
                variant="ghost">
                <Trash2 aria-hidden="true" />
            </Button>
        </div>
    );
}

function NotebookMarkdownCell({
    id,
    source,
    editable,
    disabled,
    onChange,
}: {
    id: string;
    source: string;
    editable: boolean;
    disabled: boolean;
    onChange: (source: string) => void;
}) {
    const [editing, setEditing] = useState(editable && !source.trim());

    if (!editable || !editing) {
        return (
            <div
                className="min-h-0 cursor-text px-0 py-1"
                onDoubleClick={() => editable && setEditing(true)}
                role={editable ? "button" : undefined}
                tabIndex={editable ? 0 : undefined}
                onKeyDown={(event) => {
                    if (editable && (event.key === "Enter" || event.key === " ")) setEditing(true);
                }}>
                {source.trim() ? (
                    <MarkdownContent source={source} />
                ) : (
                    <p className="text-sm text-muted-foreground">双击编辑 Markdown 内容。</p>
                )}
            </div>
        );
    }

    return (
        <div>
            <CodeMirrorEditor
                aria-label={`编辑 Markdown 单元 ${id}`}
                className="px-0 py-1"
                language="markdown"
                lineWrapping
                onValueChange={onChange}
                readOnly={disabled}
                value={source}
            />
            <div className="flex justify-end pt-1">
                <Button onClick={() => setEditing(false)} size="sm" type="button" variant="ghost">
                    完成编辑
                </Button>
            </div>
        </div>
    );
}

function NotebookCodeCell({
    id,
    source,
    editable,
    disabled,
    onChange,
}: {
    id: string;
    source: string;
    editable: boolean;
    disabled: boolean;
    onChange: (source: string) => void;
}) {
    return (
        <div>
            <CodeMirrorEditor
                aria-label={`编辑 Python 单元 ${id}`}
                className="px-0 py-1"
                language="python"
                lineWrapping
                onValueChange={onChange}
                readOnly={!editable || disabled}
                value={source}
            />
        </div>
    );
}

function runLabel(status: RunState) {
    switch (status) {
        case "queued":
            return "正在等待运行";
        case "running":
            return "代码运行中";
        case "completed":
            return "运行完成";
        case "failed":
            return "代码运行失败，请检查代码";
        case "timeout":
            return "代码运行时间过长，请检查代码后重试";
        case "resource_limit":
            return "代码运行消耗过大，请检查代码后重试";
        case "unavailable":
        case "system_failure":
            return "暂时无法运行代码，请稍后重试";
        case "unknown":
            return "暂时无法获取运行结果";
        default:
            return "";
    }
}

export function NotebookEditor({
    offeringId,
    taskId,
    taskSlug,
    initialDocument,
    initialRevision,
    executionAvailable,
    hasPendingSubmission,
    instructionsContent,
    taskActivityContent,
}: {
    offeringId: string;
    taskId: string;
    taskSlug: string;
    initialDocument: NotebookDocument;
    initialRevision: number;
    executionAvailable: boolean;
    hasPendingSubmission: boolean;
    instructionsContent: ReactNode;
    taskActivityContent: ReactNode;
}) {
    const router = useRouter();
    const [document, setDocument] = useState(initialDocument);
    const [revision, setRevision] = useState(initialRevision);
    const [saveState, setSaveState] = useState<SaveState>("saved");
    const [, submitAction, submitting] = useActionState<SubmitNotebookResult, FormData>(
        async (previous, data) => {
            const submission = submitNotebookAction(previous, data).then((result) => {
                if (result.status === "error" || result.status === "unavailable") throw new Error(result.status);
                return result;
            });
            toast.promise(submission, {
                loading: "正在提交实训…",
                success: (result) =>
                    result.status === "queued" ? "已提交最新一版实训，请等待评分结果。" : "此实训正在评分，请耐心等待。",
                error: (error) =>
                    error instanceof Error && error.message === "unavailable"
                        ? "当前暂时无法提交实训，请稍后重试。"
                        : "提交未完成，请检查截止时间并重试。",
            });
            let result: SubmitNotebookResult;
            try {
                result = await submission;
            } catch (error) {
                result = { status: error instanceof Error && error.message === "unavailable" ? "unavailable" : "error" };
            }
            const workspace = await reloadNotebookAction(offeringId, taskSlug);
            if (
                workspace &&
                JSON.stringify(workspace.document.cells.map((cell) => cell.source)) ===
                    JSON.stringify(documentRef.current.cells.map((cell) => cell.source))
            ) {
                revisionRef.current = workspace.revision;
                setRevision(workspace.revision);
                savedRef.current = JSON.stringify(documentRef.current);
            }
            router.refresh();
            return result;
        },
        { status: "error" }
    );
    const [runState, setRunState] = useState<RunState>("idle");
    const [runOutputs, setRunOutputs] = useState<RunOutput[]>([]);
    const [focusedCellId, setFocusedCellId] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState("instructions");
    const [runId, setRunId] = useState<string>();
    const [startingRun, setStartingRun] = useState(false);
    const saveRef = useRef<() => Promise<boolean>>(async () => false);
    const documentRef = useRef(document);
    const revisionRef = useRef(initialRevision);
    const savedRef = useRef(JSON.stringify(initialDocument));
    const savingRef = useRef(false);
    documentRef.current = document;

    const save = useCallback(
        async (notify = false) => {
            if (savingRef.current) return false;
            const snapshot = documentRef.current;
            const serialized = JSON.stringify(snapshot);
            if (serialized === savedRef.current) {
                setSaveState("saved");
                return true;
            }

            savingRef.current = true;
            setSaveState("saving");
            let savedSnapshot = false;
            try {
                const resultPromise = saveNotebookAction(offeringId, taskId, snapshot, revisionRef.current).then((result) => {
                    if (result.status !== "saved") throw new Error(result.status);
                    return result;
                });
                if (notify) {
                    toast.promise(resultPromise, {
                        loading: "正在保存草稿…",
                        success: "草稿已保存",
                        error: (error) =>
                            error instanceof Error && error.message === "conflict"
                                ? "草稿在其他标签页中发生变化，请重新载入已保存版本。"
                                : "草稿保存失败，请检查网络后重试。",
                    });
                }
                const result = await resultPromise;
                if (result.status === "saved") {
                    revisionRef.current = result.revision;
                    savedRef.current = serialized;
                    setRevision(result.revision);
                    setSaveState(JSON.stringify(documentRef.current) === serialized ? "saved" : "dirty");
                    savedSnapshot = true;
                    return true;
                }
                setSaveState(result.status === "conflict" ? "conflict" : "failed");
                return false;
            } catch (error) {
                const conflict = error instanceof Error && error.message === "conflict";
                setSaveState(conflict ? "conflict" : "failed");
                if (!notify) {
                    toast.add({
                        id: "notebook-save",
                        title: conflict
                            ? "草稿在其他标签页中发生变化，请重新载入已保存版本。"
                            : "草稿保存失败，请检查网络后重试。",
                        type: "error",
                    });
                }
                return false;
            } finally {
                savingRef.current = false;
                if (savedSnapshot && JSON.stringify(documentRef.current) !== savedRef.current) {
                    setSaveState("dirty");
                    queueMicrotask(() => void saveRef.current());
                }
            }
        },
        [offeringId, taskId]
    );
    saveRef.current = save;

    const serialized = JSON.stringify(document);
    useEffect(() => {
        if (serialized === savedRef.current) {
            if (saveState !== "saved") setSaveState("saved");
            return;
        }
        if (saveState !== "dirty") return;
        const timer = window.setTimeout(() => void save(), 800);
        return () => window.clearTimeout(timer);
    }, [serialized, save, saveState]);

    useEffect(() => {
        if (!hasPendingSubmission) return;
        const timer = window.setInterval(() => router.refresh(), 3000);
        return () => window.clearInterval(timer);
    }, [hasPendingSubmission, router]);

    useEffect(() => {
        if (!runId) return;
        let stopped = false;
        let timer: number | undefined;
        const poll = async () => {
            let result: ApiRunStatus;
            try {
                result = await readRunStatusAction(runId);
            } catch {
                if (!stopped) setRunState("system_failure");
                return;
            }
            if (stopped) return;
            if (result.status === "queued" || result.status === "running") {
                setRunState(result.status);
                timer = window.setTimeout(poll, 1400);
                return;
            }
            if (result.status === "unknown") {
                setRunState("system_failure");
                return;
            }
            if (result.status === "completed" || result.status === "failed") {
                setRunOutputs(result.outputs);
                setNotebookCells(
                    documentRef.current.cells.map((cell, cellIndex) =>
                        cell.cell_type === "code" && result.outputs.some((output) => output.index === cellIndex)
                            ? { ...cell, execution_count: (cell.execution_count ?? 0) + 1 }
                            : cell
                    )
                );
            }
            setRunState(result.status);
        };
        void poll();
        return () => {
            stopped = true;
            if (timer) window.clearTimeout(timer);
        };
    }, [runId]);

    function setNotebookCells(cells: NotebookCell[]) {
        const next = { ...documentRef.current, cells };
        documentRef.current = next;
        setDocument(next);
        if (saveState !== "conflict") setSaveState("dirty");
    }

    function updateCell(index: number, source: string) {
        setNotebookCells(
            documentRef.current.cells.map((cell, cellIndex) => (cellIndex === index ? { ...cell, source } : cell))
        );
    }

    function addCell(cell_type: NotebookCell["cell_type"]) {
        if (documentRef.current.cells.length >= 100) return;
        const cell: NotebookCell = {
            id: `answer-${crypto.randomUUID()}`,
            cell_type,
            metadata: { zentrix: { editable: true } },
            source: "",
            outputs: [],
            execution_count: null,
        };
        setNotebookCells([...documentRef.current.cells, cell]);
    }

    function removeCell(index: number) {
        if (documentRef.current.cells.length <= 1) return;
        setNotebookCells(documentRef.current.cells.filter((_, cellIndex) => cellIndex !== index));
    }

    function moveCell(index: number, offset: -1 | 1) {
        const cells = [...documentRef.current.cells];
        const destination = index + offset;
        if (destination < 0 || destination >= cells.length) return;
        [cells[index], cells[destination]] = [cells[destination]!, cells[index]!];
        setNotebookCells(cells);
    }

    async function reloadDraft() {
        setStartingRun(true);
        try {
            const workspace = await reloadNotebookAction(offeringId, taskSlug);
            if (!workspace) {
                setSaveState("failed");
                return;
            }
            setDocument(workspace.document);
            documentRef.current = workspace.document;
            revisionRef.current = workspace.revision;
            setRevision(workspace.revision);
            savedRef.current = JSON.stringify(workspace.document);
            setSaveState("saved");
        } catch {
            setSaveState("failed");
        } finally {
            setStartingRun(false);
        }
    }

    async function runNotebook(cellIndex: number | null = null) {
        if (savingRef.current || submitting || saveState !== "saved") return;
        const snapshot = documentRef.current;
        setStartingRun(true);
        setRunOutputs([]);
        setRunState("queued");
        setRunId(undefined);
        try {
            const formData = new FormData();
            formData.set("offeringId", offeringId);
            formData.set("taskId", taskId);
            formData.set("revision", String(revisionRef.current));
            formData.set("document", JSON.stringify(snapshot));
            formData.set("cellIndex", cellIndex === null ? "" : String(cellIndex));
            const result = await requestRunAction({ status: "error" }, formData);
            if (result.status === "queued" && result.runId) {
                setRunId(result.runId);
                setRunState("queued");
                if (typeof result.revision === "number") {
                    revisionRef.current = result.revision;
                    setRevision(result.revision);
                    savedRef.current = JSON.stringify(snapshot);
                    setSaveState("saved");
                }
            } else {
                setRunState(result.status === "unavailable" ? "unavailable" : "system_failure");
            }
        } catch {
            setRunState("system_failure");
        } finally {
            setStartingRun(false);
        }
    }

    const saveLabel =
        saveState === "saving"
            ? "正在保存…"
            : saveState === "dirty"
              ? "有未保存的修改"
              : saveState === "saved"
                ? "草稿已保存"
                : saveState === "conflict"
                  ? "草稿发生冲突"
                  : "保存失败";

    return (
        <Tabs className="min-w-0 gap-6" onValueChange={(value) => setActiveTab(String(value))} value={activeTab}>
            <TabsList aria-label="实训内容" className="min-h-11 w-full" variant="line">
                <TabsTrigger className="min-h-11 px-4" value="instructions">
                    实训说明
                </TabsTrigger>
                <TabsTrigger className="min-h-11 px-4" value="notebook">
                    Notebook
                </TabsTrigger>
                <TabsTrigger className="min-h-11 px-4" value="results">
                    结果
                </TabsTrigger>
            </TabsList>

            <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="instructions">
                <section aria-labelledby="task-instructions-title" className="flex max-w-5xl flex-col gap-3">
                    <h2 className="text-lg font-semibold" id="task-instructions-title">
                        实训说明
                    </h2>
                    {instructionsContent}
                </section>
            </TabsContent>

            <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="notebook">
                <section aria-labelledby="notebook-title" className="flex flex-col gap-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-lg font-semibold" id="notebook-title">
                                Notebook 工作区
                            </h2>
                            <Badge
                                role="status"
                                aria-live="polite"
                                variant={saveState === "failed" || saveState === "conflict" ? "destructive" : "secondary"}>
                                {saveState === "saving" ? (
                                    <Spinner aria-hidden="true" data-icon="inline-start" />
                                ) : saveState === "saved" ? (
                                    <Check aria-hidden="true" data-icon="inline-start" />
                                ) : (
                                    <AlertCircle aria-hidden="true" data-icon="inline-start" />
                                )}
                                {saveLabel}
                            </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                className="min-h-11 whitespace-nowrap"
                                disabled={document.cells.length >= 100 || saveState === "conflict" || startingRun || submitting}
                                onClick={() => addCell("code")}
                                type="button"
                                variant="outline">
                                新增 Python 单元
                            </Button>
                            <Button
                                className="min-h-11 whitespace-nowrap"
                                disabled={document.cells.length >= 100 || saveState === "conflict" || startingRun || submitting}
                                onClick={() => addCell("markdown")}
                                type="button"
                                variant="outline">
                                新增文本单元
                            </Button>
                            {saveState === "conflict" ? (
                                <Button
                                    className="min-h-11 whitespace-nowrap"
                                    onClick={() => void reloadDraft()}
                                    type="button"
                                    variant="destructive">
                                    <RefreshCw aria-hidden="true" data-icon="inline-start" />
                                    重新载入已保存版本
                                </Button>
                            ) : null}
                            <Button
                                className="min-h-11 whitespace-nowrap"
                                disabled={saveState === "saving" || saveState === "conflict" || startingRun || submitting}
                                onClick={() => void save(true)}
                                type="button"
                                variant="outline">
                                <Save aria-hidden="true" data-icon="inline-start" />
                                保存草稿
                            </Button>
                            <Button
                                className="min-h-11 whitespace-nowrap"
                                disabled={
                                    !executionAvailable ||
                                    startingRun ||
                                    submitting ||
                                    saveState !== "saved" ||
                                    runState === "queued" ||
                                    runState === "running"
                                }
                                onClick={() => void runNotebook()}
                                type="button">
                                <Play aria-hidden="true" data-icon="inline-start" />
                                {startingRun ? "正在启动…" : "运行代码"}
                            </Button>
                            <form action={submitAction} onSubmit={() => setActiveTab("results")}>
                                <input name="offeringId" type="hidden" value={offeringId} />
                                <input name="taskId" type="hidden" value={taskId} />
                                <input name="taskSlug" type="hidden" value={taskSlug} />
                                <input name="revision" type="hidden" value={revision} />
                                <input name="document" type="hidden" value={serialized} />
                                <Button
                                    className="min-h-11 whitespace-nowrap"
                                    disabled={
                                        !executionAvailable ||
                                        submitting ||
                                        startingRun ||
                                        hasPendingSubmission ||
                                        saveState !== "saved"
                                    }
                                    type="submit"
                                    variant="secondary">
                                    {submitting ? (
                                        <Spinner aria-hidden="true" data-icon="inline-start" />
                                    ) : (
                                        <Save aria-hidden="true" data-icon="inline-start" />
                                    )}
                                    {submitting ? "正在提交…" : "提交实训"}
                                </Button>
                            </form>
                        </div>
                    </div>

                    <p className="text-sm text-muted-foreground">
                        教师批改前可随时重新提交，最新一次提交会覆盖之前的未批改记录，教师只需批改最新一版；教师批改后再次提交会生成新的提交。
                    </p>

                    {!executionAvailable ? (
                        <ToastAlert id="notebook-execution">
                            <AlertDescription>
                                暂时无法运行代码或提交实训，你仍可编辑并保存草稿。请稍后重试或联系教师。
                            </AlertDescription>
                        </ToastAlert>
                    ) : null}
                    {runState !== "idle" ? (
                        <ToastAlert
                            id="notebook-run"
                            role="status"
                            aria-live="polite"
                            type="info"
                            variant={runState === "system_failure" || runState === "failed" ? "destructive" : "default"}>
                            <AlertDescription>{runLabel(runState)}</AlertDescription>
                        </ToastAlert>
                    ) : null}
                    <div className="flex flex-col">
                        {document.cells.map((cell, index) => {
                            const editable = canEdit(cell);
                            const source = sourceText(cell.source);
                            const disabled = startingRun || submitting;
                            const active = focusedCellId === cell.id;
                            const output =
                                cell.cell_type === "code" ? runOutputs.find((item) => item.index === index) : undefined;
                            const outputText = output ? [output.stdout, output.stderr].filter(Boolean).join("\n") : "";
                            const hasOutput = output !== undefined;

                            return (
                                <CellContainer
                                    cellType={cell.cell_type}
                                    codeContent={
                                        <div className="flex min-w-0 flex-col gap-1">
                                            <div className="flex min-h-7 items-center gap-2 text-xs text-muted-foreground">
                                                <span className="font-medium">
                                                    {cell.cell_type === "code" ? "Python" : "Markdown"}
                                                </span>
                                                {!editable ? <Badge variant="outline">模板内容</Badge> : null}
                                            </div>
                                            {cell.cell_type === "code" ? (
                                                <NotebookCodeCell
                                                    disabled={disabled}
                                                    editable={editable}
                                                    id={cell.id}
                                                    onChange={(nextSource) => updateCell(index, nextSource)}
                                                    source={source}
                                                />
                                            ) : (
                                                <NotebookMarkdownCell
                                                    disabled={disabled}
                                                    editable={editable}
                                                    id={cell.id}
                                                    onChange={(nextSource) => updateCell(index, nextSource)}
                                                    source={source}
                                                />
                                            )}
                                        </div>
                                    }
                                    gutterContent={
                                        cell.cell_type === "code" ? (
                                            <div className="flex shrink-0 flex-nowrap items-center gap-1 whitespace-nowrap">
                                                <PlayButton
                                                    executionState={
                                                        runState === "queued" || runState === "running" ? runState : "idle"
                                                    }
                                                    cellType="code"
                                                    isFocused={active}
                                                    onExecute={() => void runNotebook(index)}
                                                    onInterrupt={() => undefined}
                                                    gutterMode
                                                    className={
                                                        !executionAvailable || disabled || saveState !== "saved"
                                                            ? "pointer-events-none opacity-50"
                                                            : ""
                                                    }
                                                />
                                                <ExecutionCount
                                                    className="shrink-0 whitespace-nowrap"
                                                    count={cell.execution_count ?? null}
                                                />
                                            </div>
                                        ) : undefined
                                    }
                                    id={cell.id}
                                    isFocused={active}
                                    key={cell.id}
                                    onFocus={() => setFocusedCellId(cell.id)}
                                    outputContent={
                                        hasOutput ? (
                                            <div aria-label={`单元 ${index + 1} 输出`} className="min-w-0" role="region">
                                                <CodeMirrorEditor
                                                    className="min-h-0"
                                                    language="plain"
                                                    readOnly
                                                    value={
                                                        outputText ||
                                                        (output?.failed ? "执行失败，但没有返回输出。" : "（没有输出）")
                                                    }
                                                />
                                            </div>
                                        ) : undefined
                                    }
                                    rightGutterContent={
                                        editable ? (
                                            <NotebookCellActions
                                                count={document.cells.length}
                                                disabled={saveState === "conflict" || disabled}
                                                editable={editable}
                                                index={index}
                                                onMove={(offset) => moveCell(index, offset)}
                                                onRemove={() => removeCell(index)}
                                            />
                                        ) : undefined
                                    }
                                />
                            );
                        })}
                    </div>
                </section>
            </TabsContent>

            <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="results">
                <div className="flex min-w-0 flex-col gap-8">{taskActivityContent}</div>
            </TabsContent>
        </Tabs>
    );
}
