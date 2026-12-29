"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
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
import {
    acknowledgeNotebookPersistence,
    draftStateAfterEdit,
    matchesNotebookDraft,
    resolveRunOutputs,
    updateRunCounts,
    type SaveState,
} from "@/lib/notebook-editor-state";
import { installNotebookLeaveGuard } from "@/lib/notebook-navigation";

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
    readOnly = false,
    offeringId,
    taskId,
    taskSlug,
    initialDocument,
    initialRevision,
    executionAvailable: available,
    hasPendingSubmission,
    instructionsContent,
    taskActivityContent,
}: {
    offeringId: string;
    taskId: string;
    taskSlug: string;
    readOnly?: boolean;
    initialDocument: NotebookDocument;
    initialRevision: number;
    executionAvailable: boolean;
    hasPendingSubmission: boolean;
    instructionsContent: ReactNode;
    taskActivityContent: ReactNode;
}) {
    const executionAvailable = available && !readOnly;
    const router = useRouter();
    const [document, setDocument] = useState(initialDocument);
    const [revision, setRevision] = useState(initialRevision);
    const documentRef = useRef(initialDocument);
    const revisionRef = useRef(initialRevision);
    const savedRef = useRef(JSON.stringify(initialDocument));
    const [saveState, renderSaveState] = useState<SaveState>("saved");
    const saveStateRef = useRef<SaveState>("saved");
    const savingRef = useRef(false);
    const startingRunRef = useRef(false);
    const submittingRef = useRef(false);
    const setSaveState = useCallback((next: SaveState) => {
        saveStateRef.current = next;
        renderSaveState(next);
    }, []);
    const markPersisted = useCallback(
        (result: { revision?: number }, serializedSnapshot: string) => {
            const persisted = acknowledgeNotebookPersistence(result, serializedSnapshot, JSON.stringify(documentRef.current));
            if (!persisted) return;
            revisionRef.current = persisted.revision;
            savedRef.current = persisted.saved;
            setRevision(persisted.revision);
            setSaveState(persisted.state);
        },
        [setSaveState]
    );

    const [, submitAction, submitting] = useActionState<SubmitNotebookResult, FormData>(
        async (previous, data) => {
            submittingRef.current = true;
            const snapshot = documentRef.current;
            const serializedSnapshot = JSON.stringify(snapshot);
            const expectedRevision = revisionRef.current;
            try {
                if (saveStateRef.current !== "saved") return { status: "error" };
                data.set("revision", String(expectedRevision));
                data.set("document", serializedSnapshot);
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
                // Submit can persist before failing to enqueue. Only adopt a read-back of
                // the submitted snapshot, never mark the current mutable draft as saved.
                const workspace = await reloadNotebookAction(offeringId, taskSlug).catch(() => null);
                if (workspace && workspace.revision > expectedRevision && matchesNotebookDraft(workspace.document, snapshot)) {
                    markPersisted(workspace, serializedSnapshot);
                }
                router.refresh();
                return result;
            } finally {
                submittingRef.current = false;
            }
        },
        { status: "error" }
    );
    const [runState, setRunState] = useState<RunState>("idle");
    const [runOutputs, setRunOutputs] = useState<ReadonlyMap<string, RunOutput>>(() => new Map());
    const [runCounts, setRunCounts] = useState<ReadonlyMap<string, number>>(() => new Map());
    const [focusedCellId, setFocusedCellId] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState("instructions");
    const [activeRun, setActiveRun] = useState<{ id: string; cells: NotebookCell[] }>();
    const [startingRun, setStartingRun] = useState(false);
    const runPending = runState === "queued" || runState === "running";

    useEffect(
        () => installNotebookLeaveGuard(
            () => saveStateRef.current,
            () => {
                setActiveTab("notebook");
                toast.add({
                    id: "notebook-leave",
                    title: "Notebook 还有未保存的修改，请先保存或解决冲突，再退出登录。",
                    type: "error",
                });
            }
        ),
        []
    );

    const save = useCallback(
        async (notify = false) => {
            if (
                readOnly || savingRef.current || startingRunRef.current || submittingRef.current ||
                saveStateRef.current === "conflict"
            ) return;
            const snapshot = documentRef.current;
            const serialized = JSON.stringify(snapshot);
            if (serialized === savedRef.current && saveStateRef.current === "saved") return;

            savingRef.current = true;
            setSaveState("saving");
            try {
                const resultPromise = saveNotebookAction(offeringId, taskId, snapshot, revisionRef.current).then((result) => {
                    if (result.status !== "saved") throw new Error(result.status);
                    return result;
                });
                if (notify) {
                    toast.promise(resultPromise, {
                        loading: "正在保存草稿…",
                        success: () =>
                            JSON.stringify(documentRef.current) === serialized ? "草稿已保存" : "已保存上一版，最新修改仍待保存。",
                        error: (error) =>
                            error instanceof Error && error.message === "conflict"
                                ? "草稿在其他标签页中发生变化，请重新载入已保存版本。"
                                : "草稿保存失败，请检查网络后重试。",
                    });
                }
                const result = await resultPromise;
                markPersisted(result, serialized);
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
            } finally {
                savingRef.current = false;
            }
        },
        [offeringId, taskId, readOnly, markPersisted, setSaveState]
    );

    const setNotebookCells = useCallback((cells: NotebookCell[]) => {
        const next = { ...documentRef.current, cells };
        const unchanged = JSON.stringify(next) === savedRef.current;
        documentRef.current = next;
        setDocument(next);
        setSaveState(draftStateAfterEdit(saveStateRef.current, unchanged));
    }, [setSaveState]);

    const serialized = JSON.stringify(document);
    useEffect(() => {
        if (saveState !== "dirty" || startingRun || submitting) return;
        const timer = window.setTimeout(() => void save(), 800);
        return () => window.clearTimeout(timer);
    }, [serialized, save, saveState, startingRun, submitting]);

    useEffect(() => {
        if (!hasPendingSubmission) return;
        const timer = window.setInterval(() => router.refresh(), 3000);
        return () => window.clearInterval(timer);
    }, [hasPendingSubmission, router]);

    useEffect(() => {
        if (!activeRun) return;
        let stopped = false;
        let timer: number | undefined;
        const poll = async () => {
            let result: ApiRunStatus;
            try {
                result = await readRunStatusAction(activeRun.id);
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
                const outputs = resolveRunOutputs(activeRun.cells, result.outputs);
                setRunOutputs(outputs);
                setRunCounts((previous) => updateRunCounts(previous, activeRun.cells, outputs));
            }
            setRunState(result.status);
        };
        void poll();
        return () => {
            stopped = true;
            if (timer) window.clearTimeout(timer);
        };
    }, [activeRun]);

    function updateCell(id: string, source: string) {
        setNotebookCells(documentRef.current.cells.map((cell) => (cell.id === id ? { ...cell, source } : cell)));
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
        if (startingRunRef.current || runPending || !window.confirm("重新载入已保存的版本？当前未保存的修改将丢失。")) return;
        startingRunRef.current = true;
        setStartingRun(true);
        try {
            const workspace = await reloadNotebookAction(offeringId, taskSlug);
            if (!workspace) throw new Error("reload failed");
            setDocument(workspace.document);
            documentRef.current = workspace.document;
            markPersisted(workspace, JSON.stringify(workspace.document));
            setRunOutputs(new Map());
            setRunCounts(new Map());
        } catch {
            toast.add({ id: "notebook-reload", title: "暂时无法重新载入草稿，请稍后重试。", type: "error" });
        } finally {
            startingRunRef.current = false;
            setStartingRun(false);
        }
    }

    async function runNotebook(cellId: string | null = null) {
        if (
            !executionAvailable || startingRunRef.current || submittingRef.current || runPending ||
            saveStateRef.current !== "saved"
        ) return;
        const snapshot = documentRef.current;
        const cellIndex = cellId === null ? null : snapshot.cells.findIndex((cell) => cell.id === cellId);
        if (cellIndex === -1) return;
        const serializedSnapshot = JSON.stringify(snapshot);
        startingRunRef.current = true;
        setStartingRun(true);
        setRunOutputs(new Map());
        setRunState("queued");
        setActiveRun(undefined);
        try {
            const formData = new FormData();
            formData.set("offeringId", offeringId);
            formData.set("taskId", taskId);
            formData.set("revision", String(revisionRef.current));
            formData.set("document", serializedSnapshot);
            formData.set("cellIndex", cellIndex === null ? "" : String(cellIndex));
            const result = await requestRunAction({ status: "error" }, formData);
            markPersisted(result, serializedSnapshot);

            if (result.status === "queued") {
                setActiveRun({ id: result.runId, cells: snapshot.cells });
            } else {
                setRunState(result.status === "unavailable" ? "unavailable" : "system_failure");
            }
        } catch {
            setRunState("system_failure");
        } finally {
            startingRunRef.current = false;
            setStartingRun(false);
        }
    }

    function onSubmit(event: SubmitEvent<HTMLFormElement>) {
        if (
            !executionAvailable || hasPendingSubmission || startingRunRef.current || submittingRef.current ||
            saveStateRef.current !== "saved"
        ) {
            event.preventDefault();
            return;
        }
        setActiveTab("results");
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
                                disabled={
                                    readOnly ||
                                    document.cells.length >= 100 ||
                                    saveState === "conflict" ||
                                    startingRun ||
                                    submitting
                                }
                                onClick={() => addCell("code")}
                                type="button"
                                variant="outline">
                                新增 Python 单元
                            </Button>
                            <Button
                                className="min-h-11 whitespace-nowrap"
                                disabled={
                                    readOnly ||
                                    document.cells.length >= 100 ||
                                    saveState === "conflict" ||
                                    startingRun ||
                                    submitting
                                }
                                onClick={() => addCell("markdown")}
                                type="button"
                                variant="outline">
                                新增文本单元
                            </Button>
                            {saveState === "conflict" ? (
                                <Button
                                    className="min-h-11 whitespace-nowrap"
                                    disabled={readOnly || startingRun || runPending || submitting}
                                    onClick={() => void reloadDraft()}
                                    type="button"
                                    variant="destructive">
                                    <RefreshCw aria-hidden="true" data-icon="inline-start" />
                                    重新载入已保存版本
                                </Button>
                            ) : null}
                            <Button
                                className="min-h-11 whitespace-nowrap"
                                disabled={
                                    readOnly || saveState === "saving" || saveState === "conflict" || startingRun || submitting
                                }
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
                                    runPending
                                }
                                onClick={() => void runNotebook()}
                                type="button">
                                <Play aria-hidden="true" data-icon="inline-start" />
                                {startingRun ? "正在启动…" : "运行代码"}
                            </Button>
                            <form action={submitAction} onSubmit={onSubmit}>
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

                    {!readOnly && saveState !== "saved" ? (
                        <p className="text-sm text-muted-foreground">
                            切换工作空间或离开前，请等到显示「草稿已保存」。保存失败时可重试；发生冲突时，建议先复制修改，再重新载入草稿。
                        </p>
                    ) : null}
                    <p className="text-sm text-muted-foreground">
                        教师批改前可随时重新提交，最新一次提交会覆盖之前的未批改记录，教师只需批改最新一版；教师批改后再次提交会生成新的提交。
                    </p>

                    {!available && !readOnly ? (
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
                            const disabled = readOnly || submitting || (saveState === "conflict" && startingRun);
                            const active = focusedCellId === cell.id;
                            const output = cell.cell_type === "code" ? runOutputs.get(cell.id) : undefined;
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
                                                    onChange={(nextSource) => updateCell(cell.id, nextSource)}
                                                    source={source}
                                                />
                                            ) : (
                                                <NotebookMarkdownCell
                                                    disabled={disabled}
                                                    editable={editable}
                                                    id={cell.id}
                                                    onChange={(nextSource) => updateCell(cell.id, nextSource)}
                                                    source={source}
                                                />
                                            )}
                                        </div>
                                    }
                                    gutterContent={
                                        cell.cell_type === "code" ? (
                                            <div className="flex shrink-0 flex-nowrap items-center gap-1 whitespace-nowrap">
                                                <PlayButton
                                                    executionState={runPending ? runState : "idle"}
                                                    cellType="code"
                                                    isFocused={active}
                                                    onExecute={() => void runNotebook(cell.id)}
                                                    onInterrupt={() => undefined}
                                                    gutterMode
                                                    className={
                                                        !executionAvailable || disabled || startingRun || saveState !== "saved"
                                                            ? "pointer-events-none opacity-50"
                                                            : ""
                                                    }
                                                />
                                                <ExecutionCount
                                                    className="shrink-0 whitespace-nowrap"
                                                    count={runCounts.get(cell.id) ?? cell.execution_count ?? null}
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
                                                disabled={saveState === "conflict" || startingRun || disabled}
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
