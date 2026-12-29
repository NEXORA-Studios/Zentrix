"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

import type { LessonCheckAnswers, LessonCheckRunStatus, StudentLessonDetail } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { toast } from "@zentrix/package-shadcn_ui/components/toast";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@zentrix/package-shadcn_ui/components/card";
import { Checkbox } from "@zentrix/package-shadcn_ui/components/checkbox";
import { FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@zentrix/package-shadcn_ui/components/field";
import { RadioGroup, RadioGroupItem } from "@zentrix/package-shadcn_ui/components/radio-group";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { CodeCell } from "@zentrix/package-nteract/components/cell/CodeCell";
import {
    readCheckRunStatusAction,
    requestCheckRunAction,
    submitCheckAction,
    type CheckState,
} from "@/app/actions/lesson-check";
import { MarkdownContent } from "./markdown-content";
import { objectiveOptions, objectiveAnswer, isAnswered } from "@/lib/lesson-check-answers";

type Check = NonNullable<StudentLessonDetail["check"]>;
type Phase = "idle" | "queued" | "running" | "grading";

const POLL_INTERVAL_MS = 1500;
const POLL_ATTEMPTS = 300;

const phaseLabel: Record<Phase, string> = {
    idle: "",
    queued: "正在等待评分…",
    running: "正在检查编程题答案…",
    grading: "正在汇总成绩…",
};

const errorCopy = {
    failed: "答案暂时无法提交，请检查代码与选项后重试。",
    unavailable: "暂时无法完成评分，请稍后重试或联系教师。",
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function updateAnswer(current: LessonCheckAnswers, questionId: string, value: LessonCheckAnswers[string]): LessonCheckAnswers {
    return { ...current, [questionId]: value };
}

export function LessonCheckForm({
    offeringId,
    lessonSlug,
    check,
    readOnly = false,
}: {
    offeringId: string;
    lessonSlug: string;
    check: Check;
    readOnly?: boolean;
}) {
    const [answers, setAnswers] = useState<LessonCheckAnswers>({});
    const [state, setState] = useState<CheckState>({});
    const [pending, setPending] = useState(false);
    const [phase, setPhase] = useState<Phase>("idle");
    const [run, setRun] = useState<LessonCheckRunStatus | null>(null);
    const [activeQuestion, setActiveQuestion] = useState(0);

    const programming = check.questions.filter((question) => question.kind === "python");
    const needsExecution = programming.length > 0;
    const executionReady = !needsExecution || check.executionAvailable;
    const missingCode = programming.some((question) => {
        const value = answers[question.id];
        return typeof value !== "string" || value.trim().length === 0;
    });
    const canSubmit = !readOnly && !pending && executionReady && !missingCode;
    const questionResults = run && "questions" in run ? run.questions : [];
    const currentQuestion = check.questions[activeQuestion];
    const answeredCount = check.questions.filter((question) => isAnswered(answers[question.id])).length;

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
        if (pending || readOnly) return;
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
                loading: needsExecution ? "正在提交并检查编程题答案…" : "正在提交章节检测…",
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
        <form aria-busy={pending} className="min-w-0" onSubmit={handleSubmit}>
            <FieldGroup>
                <FieldSet className="min-w-0" disabled={pending}>
                    <FieldLegend className="sr-only">章节检测题目</FieldLegend>
                    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_15rem] lg:items-start">
                        {currentQuestion ? (
                            <Card aria-labelledby={`question-${currentQuestion.id}`} className="min-w-0 gap-0 py-0">
                                <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b py-4">
                                    <CardTitle aria-live="polite">
                                        第{" "}
                                        <span className="font-semibold text-foreground tabular-nums">{activeQuestion + 1}</span>{" "}
                                        题<span className="mx-2">/</span>共 {check.questions.length} 题
                                    </CardTitle>
                                    <CardDescription className="shrink-0">
                                        {currentQuestion.points} 分{currentQuestion.kind === "multiple_choice" ? " · 多选" : ""}
                                        {currentQuestion.kind === "python" ? " · 编程" : ""}
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="py-6" key={currentQuestion.id}>
                                    <div className="flex min-w-0 items-baseline gap-2 text-[0.9375rem] leading-7">
                                        <span className="shrink-0 font-medium text-muted-foreground tabular-nums">
                                            {activeQuestion + 1}.
                                        </span>
                                        <div className="min-w-0 font-medium" id={`question-${currentQuestion.id}`}>
                                            <MarkdownContent source={currentQuestion.promptMarkdown} />
                                        </div>
                                    </div>

                                    {currentQuestion.kind === "python" ? (
                                        <div className="mt-5 flex flex-col gap-2 ps-6">
                                            <CodeCell
                                                aria-labelledby={`question-${currentQuestion.id}`}
                                                cellType="code"
                                                id={`answer-${currentQuestion.id}`}
                                                language="python"
                                                onValueChange={(code) =>
                                                    setAnswers((current) => updateAnswer(current, currentQuestion.id, code))
                                                }
                                                placeholder="# 在此编写你的代码。"
                                                value={
                                                    typeof answers[currentQuestion.id] === "string"
                                                        ? String(answers[currentQuestion.id])
                                                        : ""
                                                }
                                            />
                                            <p className="text-xs text-muted-foreground">
                                                提交后可查看得分和公开测试用例的通过情况。
                                            </p>
                                        </div>
                                    ) : currentQuestion.kind === "multiple_choice" ? (
                                        <div
                                            aria-labelledby={`question-${currentQuestion.id}`}
                                            className="mt-5 ps-6"
                                            role="group">
                                            <div className="flex flex-wrap gap-2">
                                                {objectiveOptions(currentQuestion).map((option) => {
                                                    const selected = answers[currentQuestion.id];
                                                    const id = `${currentQuestion.id}-${option.id}`;
                                                    return (
                                                        <FieldLabel
                                                            className="min-h-11 w-fit max-w-full rounded-md border px-3 py-2"
                                                            htmlFor={id}
                                                            key={option.id}>
                                                            <Checkbox
                                                                checked={
                                                                    Array.isArray(selected) && selected.includes(option.id)
                                                                }
                                                                id={id}
                                                                onCheckedChange={() =>
                                                                    toggleMultipleChoice(currentQuestion.id, option.id)
                                                                }
                                                            />
                                                            <span className="min-w-0 wrap-anywhere whitespace-normal">
                                                                {option.label}
                                                            </span>
                                                        </FieldLabel>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ) : (
                                        <RadioGroup
                                            aria-labelledby={`question-${currentQuestion.id}`}
                                            className="mt-5 flex flex-row flex-wrap gap-2 ps-6"
                                            onValueChange={(value) =>
                                                setAnswers((current) =>
                                                    updateAnswer(
                                                        current,
                                                        currentQuestion.id,
                                                        objectiveAnswer(currentQuestion.kind, value)
                                                    )
                                                )
                                            }
                                            value={
                                                typeof answers[currentQuestion.id] === "boolean"
                                                    ? String(answers[currentQuestion.id])
                                                    : typeof answers[currentQuestion.id] === "string"
                                                      ? String(answers[currentQuestion.id])
                                                      : ""
                                            }>
                                            {objectiveOptions(currentQuestion).map((option) => {
                                                const id = `${currentQuestion.id}-${option.id}`;
                                                return (
                                                    <FieldLabel
                                                        className="min-h-11 w-fit max-w-full rounded-md border px-3 py-2"
                                                        htmlFor={id}
                                                        key={option.id}>
                                                        <RadioGroupItem id={id} value={option.id} />
                                                        <span className="min-w-0 wrap-anywhere whitespace-normal">
                                                            {option.label}
                                                        </span>
                                                    </FieldLabel>
                                                );
                                            })}
                                        </RadioGroup>
                                    )}
                                </CardContent>
                                <CardFooter className="justify-between gap-3 border-t py-4">
                                    <Button
                                        className="min-h-11"
                                        disabled={activeQuestion === 0}
                                        onClick={() => setActiveQuestion((index) => Math.max(0, index - 1))}
                                        type="button"
                                        variant="outline">
                                        <ArrowLeft aria-hidden="true" data-icon="inline-start" />
                                        上一题
                                    </Button>
                                    <Button
                                        className="min-h-11"
                                        disabled={activeQuestion === check.questions.length - 1}
                                        onClick={() =>
                                            setActiveQuestion((index) => Math.min(check.questions.length - 1, index + 1))
                                        }
                                        type="button"
                                        variant="outline">
                                        下一题
                                        <ArrowRight aria-hidden="true" data-icon="inline-end" />
                                    </Button>
                                </CardFooter>
                            </Card>
                        ) : null}

                        <nav aria-label="答题卡">
                            <Card className="min-w-0 gap-4 py-4">
                                <CardHeader>
                                    <CardTitle>答题卡</CardTitle>
                                    <CardDescription>点击题号切换题目</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <ol className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
                                        {check.questions.map((question, index) => {
                                            const answer = answers[question.id];
                                            const answered = isAnswered(answer);
                                            const current = index === activeQuestion;
                                            return (
                                                <li key={question.id}>
                                                    <Button
                                                        aria-current={current ? "step" : undefined}
                                                        aria-label={`第 ${index + 1} 题，${current ? "当前题目，" : ""}${answered ? "已作答" : "未作答"}`}
                                                        className="size-11 min-h-11 min-w-11 p-0 tabular-nums"
                                                        variant={current ? "default" : answered ? "secondary" : "outline"}
                                                        onClick={() => setActiveQuestion(index)}
                                                        type="button">
                                                        {index + 1}
                                                    </Button>
                                                </li>
                                            );
                                        })}
                                    </ol>
                                </CardContent>
                                <CardFooter className="flex-col items-start gap-2">
                                    <p aria-live="polite" className="text-sm font-medium tabular-nums">
                                        已答 {answeredCount} / {check.questions.length} 题
                                    </p>
                                    <p className="text-xs text-muted-foreground">实心为当前题，浅色为已答，空白为未答。</p>
                                </CardFooter>
                            </Card>
                        </nav>
                    </div>
                </FieldSet>

                {!executionReady ? (
                    <ToastAlert type="warning">
                        <AlertDescription>本章节检测暂时无法提交，请稍后重试或联系教师。</AlertDescription>
                    </ToastAlert>
                ) : null}

                {run && (run.status === "timeout" || run.status === "resource_limit") ? (
                    <ToastAlert type="warning">
                        <AlertDescription>
                            部分编程题未能完成评分（{run.status === "timeout" ? "代码运行时间过长" : "代码运行消耗过大"}
                            ），相关题目按 0 分计入。请检查代码后重新提交。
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
                        {pending ? "正在提交…" : "提交全部答案"}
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
