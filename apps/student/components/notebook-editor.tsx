"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Play, RefreshCw, Save } from "lucide-react";

import type {
    NotebookDocument,
    NotebookCell,
    RunOutput,
    RunStatus as ApiRunStatus,
    SubmitNotebookResult,
} from "@zentrix/api-client/types";
import { ToastAlert } from "@zentrix/ui/components/toast-alert";
import { toast } from "@zentrix/ui/components/toast";
import { AlertDescription } from "@zentrix/ui/components/alert";
import { Badge } from "@zentrix/ui/components/badge";
import { Button } from "@zentrix/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zentrix/ui/components/card";
import { CodeBlock, CodeBlockContent } from "@zentrix/ui/components/code-block";
import { Field, FieldLabel } from "@zentrix/ui/components/field";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Textarea } from "@zentrix/ui/components/textarea";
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

function runLabel(status: RunState) {
    switch (status) {
        case "queued":
            return "代码正在排队";
        case "running":
            return "代码运行中";
        case "completed":
            return "运行完成";
        case "failed":
            return "本次运行未全部成功";
        case "timeout":
        case "resource_limit":
            return "运行超出时间或资源限制";
        case "unavailable":
            return "运行服务暂时不可用";
        case "system_failure":
            return "运行服务暂时不可用";
        case "unknown":
            return "无法读取运行状态";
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
}: {
    offeringId: string;
    taskId: string;
    taskSlug: string;
    initialDocument: NotebookDocument;
    initialRevision: number;
    executionAvailable: boolean;
    hasPendingSubmission: boolean;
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
                loading: "正在提交并启动自动判分…",
                success: (result) => (result.status === "queued" ? "提交已进入自动测试队列。" : "此实训已有提交正在测试。"),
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
    const [runReason, setRunReason] = useState<string>();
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
            if (result.status === "completed" || result.status === "failed") setRunOutputs(result.outputs);
            if (result.status === "timeout" || result.status === "resource_limit" || result.status === "system_failure") {
                setRunReason(result.reason);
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

    async function runNotebook() {
        if (savingRef.current || submitting || saveState !== "saved") return;
        const snapshot = documentRef.current;
        setStartingRun(true);
        setRunOutputs([]);
        setRunReason(undefined);
        setRunState("queued");
        setRunId(undefined);
        try {
            const formData = new FormData();
            formData.set("offeringId", offeringId);
            formData.set("taskId", taskId);
            formData.set("revision", String(revisionRef.current));
            formData.set("document", JSON.stringify(snapshot));
            formData.set("cellIndex", "");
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
                        className="min-h-11"
                        disabled={document.cells.length >= 100 || saveState === "conflict" || startingRun || submitting}
                        onClick={() => addCell("code")}
                        type="button"
                        variant="outline">
                        新增 Python 单元
                    </Button>
                    <Button
                        className="min-h-11"
                        disabled={document.cells.length >= 100 || saveState === "conflict" || startingRun || submitting}
                        onClick={() => addCell("markdown")}
                        type="button"
                        variant="outline">
                        新增文本单元
                    </Button>
                    {saveState === "conflict" ? (
                        <Button className="min-h-11" onClick={() => void reloadDraft()} type="button" variant="destructive">
                            <RefreshCw aria-hidden="true" data-icon="inline-start" />
                            重新载入已保存版本
                        </Button>
                    ) : null}
                    <Button
                        className="min-h-11"
                        disabled={saveState === "saving" || saveState === "conflict" || startingRun || submitting}
                        onClick={() => void save(true)}
                        type="button"
                        variant="outline">
                        <Save aria-hidden="true" data-icon="inline-start" />
                        保存草稿
                    </Button>
                    <Button
                        className="min-h-11"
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
                    <form action={submitAction}>
                        <input name="offeringId" type="hidden" value={offeringId} />
                        <input name="taskId" type="hidden" value={taskId} />
                        <input name="taskSlug" type="hidden" value={taskSlug} />
                        <input name="revision" type="hidden" value={revision} />
                        <input name="document" type="hidden" value={serialized} />
                        <Button
                            className="min-h-11"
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

            {!executionAvailable ? (
                <ToastAlert id="notebook-execution">
                    <AlertDescription>执行服务尚未通过安全验证，目前不能运行或提交。草稿仍会保存在平台。</AlertDescription>
                </ToastAlert>
            ) : null}
            {runState !== "idle" ? (
                <ToastAlert
                    id="notebook-run"
                    role="status"
                    aria-live="polite"
                    type="info"
                    variant={runState === "system_failure" || runState === "failed" ? "destructive" : "default"}>
                    <AlertDescription>
                        {runLabel(runState)}
                        {runReason ? `：${runReason}` : ""}
                    </AlertDescription>
                </ToastAlert>
            ) : null}
            {runOutputs.length ? (
                <div className="flex flex-col gap-3" aria-label="运行结果">
                    {runOutputs.map((output) => (
                        <div className="flex flex-col gap-2" key={output.index}>
                            <p className="text-sm font-medium">
                                单元 {output.index + 1} 输出{output.failed ? " · 执行失败" : ""}
                            </p>
                            <CodeBlock>
                                <CodeBlockContent wrap>
                                    {[output.stdout, output.stderr].filter(Boolean).join("\n") || "（没有输出）"}
                                </CodeBlockContent>
                            </CodeBlock>
                        </div>
                    ))}
                </div>
            ) : null}

            <div className="flex flex-col gap-4">
                {document.cells.map((cell, index) => {
                    const editable = canEdit(cell);
                    const source = sourceText(cell.source);
                    return (
                        <Card key={cell.id}>
                            <CardHeader>
                                <CardTitle className="flex flex-wrap items-center justify-between gap-3">
                                    <span>
                                        {cell.cell_type === "code" ? `Python 单元 ${index + 1}` : `Markdown 单元 ${index + 1}`}
                                    </span>
                                    {editable ? (
                                        <div className="flex items-center gap-1">
                                            {index > 0 ? (
                                                <Button
                                                    aria-label={`将单元 ${index + 1} 上移`}
                                                    className="min-h-10"
                                                    disabled={saveState === "conflict" || startingRun || submitting}
                                                    onClick={() => moveCell(index, -1)}
                                                    size="sm"
                                                    type="button"
                                                    variant="ghost">
                                                    上移
                                                </Button>
                                            ) : null}
                                            {index < document.cells.length - 1 ? (
                                                <Button
                                                    aria-label={`将单元 ${index + 1} 下移`}
                                                    className="min-h-10"
                                                    disabled={saveState === "conflict" || startingRun || submitting}
                                                    onClick={() => moveCell(index, 1)}
                                                    size="sm"
                                                    type="button"
                                                    variant="ghost">
                                                    下移
                                                </Button>
                                            ) : null}
                                            <Button
                                                aria-label={`删除单元 ${index + 1}`}
                                                className="min-h-10"
                                                disabled={
                                                    document.cells.length <= 1 ||
                                                    saveState === "conflict" ||
                                                    startingRun ||
                                                    submitting
                                                }
                                                onClick={() => removeCell(index)}
                                                size="sm"
                                                type="button"
                                                variant="ghost">
                                                删除
                                            </Button>
                                        </div>
                                    ) : (
                                        <Badge variant="outline">模板内容</Badge>
                                    )}
                                </CardTitle>
                                <CardDescription>
                                    {editable ? "可编辑内容会自动保存为草稿。" : "此单元由课程模板提供，不能修改。"}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {editable ? (
                                    <Field>
                                        <FieldLabel
                                            className="sr-only"
                                            htmlFor={`notebook-cell-${cell.id}`}>{`编辑${cell.cell_type === "code" ? "Python" : "Markdown"}单元 ${index + 1}`}</FieldLabel>
                                        <Textarea
                                            className="min-h-40 w-full resize-y font-mono"
                                            disabled={startingRun || submitting}
                                            id={`notebook-cell-${cell.id}`}
                                            onChange={(event) => updateCell(index, event.target.value)}
                                            spellCheck={cell.cell_type === "markdown"}
                                            value={source}
                                        />
                                    </Field>
                                ) : cell.cell_type === "markdown" ? (
                                    <MarkdownContent source={source} />
                                ) : (
                                    <CodeBlock>
                                        <CodeBlockContent wrap>{source}</CodeBlockContent>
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
