"use client";

import { useState } from "react";

import type {
    LessonCheckAnswers,
    LessonCheckQuestion,
    LessonCheckRunStatus,
    StudentLessonDetail,
} from "@zentrix/api-client/types";
import { ToastAlert } from "@zentrix/ui/components/toast-alert";
import { toast } from "@zentrix/ui/components/toast";
import { AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Checkbox } from "@zentrix/ui/components/checkbox";
import { FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@zentrix/ui/components/field";
import { RadioGroup, RadioGroupItem } from "@zentrix/ui/components/radio-group";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Textarea } from "@zentrix/ui/components/textarea";
import {
    readCheckRunStatusAction,
    requestCheckRunAction,
    submitCheckAction,
    type CheckState,
} from "@/app/actions/lesson-check";
import { MarkdownContent } from "./markdown-content";

type Check = NonNullable<StudentLessonDetail["check"]>;
type Phase = "idle" | "queued" | "running" | "grading";

const POLL_INTERVAL_MS = 1500;
const POLL_ATTEMPTS = 300;

const phaseLabel: Record<Phase, string> = {
    idle: "",
    queued: "正在排队等待执行器…",
    running: "正在隔离执行器中判分…",
    grading: "正在汇总成绩…",
};

const errorCopy = {
    failed: "答案暂时无法提交，请检查代码与选项后重试。",
    unavailable: "在线判分服务暂时不可用，请稍后重试或联系教师。",
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function objectiveOptions(question: LessonCheckQuestion) {
    return question.options;
}

function updateAnswer(current: LessonCheckAnswers, questionId: string, value: string | string[]): LessonCheckAnswers {
    return { ...current, [questionId]: value };
}

export function LessonCheckForm({ offeringId, lessonSlug, check }: { offeringId: string; lessonSlug: string; check: Check }) {
    const [answers, setAnswers] = useState<LessonCheckAnswers>({});
    const [state, setState] = useState<CheckState>({});
    const [pending, setPending] = useState(false);
    const [phase, setPhase] = useState<Phase>("idle");
    const [run, setRun] = useState<LessonCheckRunStatus | null>(null);

    const programming = check.questions.filter((question) => question.kind === "python");
    const needsExecution = programming.length > 0;
    const executionReady = !needsExecution || check.executionAvailable;
    const missingCode = programming.some((question) => {
        const value = answers[question.id];
        return typeof value !== "string" || value.trim().length === 0;
    });
    const canSubmit = !pending && executionReady && !missingCode;
    const questionResults = run && "questions" in run ? run.questions : [];

    function toggleMultipleChoice(questionId: string, optionId: string) {
        setAnswers((current) => {
            const selected = new Set(Array.isArray(current[questionId]) ? current[questionId] : []);
            if (selected.has(optionId)) selected.delete(optionId);
            else selected.add(optionId);
            return updateAnswer(current, questionId, [...selected]);
        });
    }

    async function pollRun(runId: string): Promise<LessonCheckRunStatus | null> {
        for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
            await sleep(POLL_INTERVAL_MS);
            const status = await readCheckRunStatusAction(runId);
            if (status.status === "queued" || status.status === "running") {
                setPhase(status.status);
                continue;
            }
            return status;
        }
        return null;
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending) return;
        if (!executionReady) {
            setState({ error: "unavailable" });
            toast.add({ id: "lesson-check-submit", title: errorCopy.unavailable, type: "warning" });
            return;
        }

        setPending(true);
        setState({});
        setRun(null);
        let runId: string | null = null;

        try {
            const operation = (async () => {
                if (needsExecution) {
                    const codeAnswers: Record<string, string> = {};
                    for (const question of programming) {
                        codeAnswers[question.id] = String(answers[question.id] ?? "");
                    }
                    setPhase("queued");
                    const request = await requestCheckRunAction(offeringId, check.id, codeAnswers);
                    if (request.status === "unavailable") throw new Error("unavailable");
                    if (request.status !== "queued") throw new Error("failed");
                    runId = request.runId;

                    const terminal = await pollRun(request.runId);
                    if (!terminal) throw new Error("unavailable");
                    if (terminal.status === "unknown" || terminal.status === "system_failure") throw new Error("unavailable");
                    setRun(terminal);
                    setPhase("grading");
                }

                const result = await submitCheckAction(offeringId, check.id, lessonSlug, answers, runId);
                if (result.error) throw new Error(result.error);
                if (!result.result) throw new Error("failed");
                return result;
            })();
            toast.promise(operation, {
                loading: needsExecution ? "正在排队并运行编程题…" : "正在提交章节检测…",
                success: (value) => `章节检测完成 · ${value.result?.score ?? 0}%`,
                error: (error) =>
                    error instanceof Error && error.message === "unavailable" ? errorCopy.unavailable : errorCopy.failed,
            });
            const result = await operation;
            setState(result);
        } catch (error) {
            setState({ error: error instanceof Error && error.message === "unavailable" ? "unavailable" : "failed" });
        } finally {
            setPending(false);
            setPhase("idle");
        }
    }

    return (
        <form aria-busy={pending} onSubmit={handleSubmit}>
            <FieldGroup>
                <FieldSet>
                    <FieldLegend className="sr-only">章节检测题目</FieldLegend>
                    <FieldGroup className="gap-7">
                        {check.questions.map((question, index) => {
                            const questionId = `question-${question.id}`;
                            return (
                                <section aria-labelledby={questionId} className="flex flex-col gap-3" key={question.id}>
                                    <div className="flex items-start justify-between gap-4 text-sm font-medium">
                                        <div className="flex min-w-0 gap-2">
                                            <span className="shrink-0 text-muted-foreground tabular-nums">{index + 1}.</span>
                                            <div className="min-w-0" id={questionId}>
                                                <MarkdownContent source={question.promptMarkdown} />
                                            </div>
                                        </div>
                                        <span className="shrink-0 text-xs font-normal text-muted-foreground">
                                            {question.points} 分{question.kind === "multiple_choice" ? " · 多选" : ""}
                                            {question.kind === "python" ? " · 编程" : ""}
                                        </span>
                                    </div>

                                    {question.kind === "python" ? (
                                        <div className="flex flex-col gap-2 ps-6">
                                            <Textarea
                                                aria-labelledby={questionId}
                                                className="min-h-40 font-mono text-sm"
                                                onChange={(event) =>
                                                    setAnswers((current) =>
                                                        updateAnswer(current, question.id, event.target.value)
                                                    )
                                                }
                                                placeholder="# 在此编写你的代码，系统会用公开用例判分。"
                                                spellCheck={false}
                                                value={typeof answers[question.id] === "string" ? answers[question.id] : ""}
                                            />
                                            <p className="text-xs text-muted-foreground">
                                                由隔离执行器运行，仅公开用例的通过情况会返回。
                                            </p>
                                        </div>
                                    ) : question.kind === "multiple_choice" ? (
                                        <div aria-labelledby={questionId} className="flex flex-col gap-2 ps-6" role="group">
                                            {objectiveOptions(question).map((option) => {
                                                const selected = answers[question.id];
                                                const id = `${question.id}-${option.id}`;
                                                return (
                                                    <FieldLabel
                                                        className="min-h-11 rounded-md border px-3"
                                                        htmlFor={id}
                                                        key={option.id}>
                                                        <Checkbox
                                                            checked={Array.isArray(selected) && selected.includes(option.id)}
                                                            id={id}
                                                            onCheckedChange={() => toggleMultipleChoice(question.id, option.id)}
                                                        />
                                                        <span>{option.label}</span>
                                                    </FieldLabel>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <RadioGroup
                                            aria-labelledby={questionId}
                                            className="ps-6"
                                            onValueChange={(value) =>
                                                setAnswers((current) => updateAnswer(current, question.id, value))
                                            }
                                            value={typeof answers[question.id] === "string" ? answers[question.id] : ""}>
                                            {objectiveOptions(question).map((option) => {
                                                const id = `${question.id}-${option.id}`;
                                                return (
                                                    <FieldLabel
                                                        className="min-h-11 rounded-md border px-3"
                                                        htmlFor={id}
                                                        key={option.id}>
                                                        <RadioGroupItem id={id} value={option.id} />
                                                        <span>{option.label}</span>
                                                    </FieldLabel>
                                                );
                                            })}
                                        </RadioGroup>
                                    )}
                                </section>
                            );
                        })}
                    </FieldGroup>
                </FieldSet>

                {!executionReady ? (
                    <ToastAlert type="warning">
                        <AlertDescription>
                            本章节检测包含编程题，需要在隔离执行器上判分。当前执行服务未就绪（环境未启用、节点未通过安全校验，或题目使用了暂未开放的隐藏用例），暂时无法提交。
                        </AlertDescription>
                    </ToastAlert>
                ) : null}

                {run && (run.status === "timeout" || run.status === "resource_limit") ? (
                    <ToastAlert type="warning">
                        <AlertDescription>
                            编程题判分未全部完成（{run.status === "timeout" ? "超出时间限制" : "超出资源限制"}），相关题目按 0
                            分计入。
                        </AlertDescription>
                    </ToastAlert>
                ) : null}

                {state.result ? (
                    <div className="flex flex-col gap-3">
                        <p role="status" className="text-sm font-semibold">
                            本次得分：{state.result.score}% ·{" "}
                            {state.result.passed ? "检测通过" : "未通过，可以修改答案后重试。"}
                        </p>
                        {questionResults.length ? (
                            <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
                                {questionResults.map((result) => {
                                    const total = result.publicTests.length;
                                    const passed = result.publicTests.filter((test) => test.passed).length;
                                    return (
                                        <li key={result.questionId}>
                                            编程题得分 {result.score}%
                                            {total ? ` · 公开用例 ${passed}/${total} 通过` : " · 无公开用例"}
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : null}
                    </div>
                ) : null}

                {missingCode && executionReady ? (
                    <p className="text-xs text-muted-foreground">请先填写所有编程题的代码再提交。</p>
                ) : null}

                <div className="flex flex-wrap items-center gap-3">
                    <Button className="min-h-11 w-fit" disabled={!canSubmit} type="submit">
                        {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                        {pending ? "正在提交…" : "提交答案"}
                    </Button>
                    {pending && phase !== "idle" ? (
                        <span aria-live="polite" className="text-sm text-muted-foreground">
                            {phaseLabel[phase]}
                        </span>
                    ) : null}
                </div>
            </FieldGroup>
        </form>
    );
}
