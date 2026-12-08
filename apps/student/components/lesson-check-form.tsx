"use client";

import { useActionState, useState } from "react";

import type { StudentLessonDetail } from "@zentrix/api-client/types";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Checkbox } from "@zentrix/ui/components/checkbox";
import { FieldGroup, FieldLabel, FieldSet, FieldLegend } from "@zentrix/ui/components/field";
import { RadioGroup, RadioGroupItem } from "@zentrix/ui/components/radio-group";
import { Spinner } from "@zentrix/ui/components/spinner";
import { submitCheckAction } from "@/app/actions/lesson-check";
import { MarkdownContent } from "./markdown-content";

type LessonQuestion = NonNullable<StudentLessonDetail["check"]>["questions"][number];
type Answers = Record<string, string | string[]>;

export function LessonCheckForm({
    offeringId,
    lessonSlug,
    check,
}: {
    offeringId: string;
    lessonSlug: string;
    check: NonNullable<StudentLessonDetail["check"]>;
}) {
    const [state, formAction, pending] = useActionState(submitCheckAction, {});
    const [answers, setAnswers] = useState<Answers>({});

    function toggleAnswer(questionId: string, optionId: string) {
        setAnswers((current) => {
            const selected = new Set(Array.isArray(current[questionId]) ? current[questionId] : []);
            if (selected.has(optionId)) selected.delete(optionId);
            else selected.add(optionId);
            return { ...current, [questionId]: [...selected] };
        });
    }

    return (
        <form action={formAction} aria-busy={pending}>
            <FieldGroup>
                <input name="offeringId" type="hidden" value={offeringId} />
                <input name="checkId" type="hidden" value={check.id} />
                <input name="lessonPath" type="hidden" value={lessonSlug} />
                <input name="answers" type="hidden" value={JSON.stringify(answers)} />
                <FieldSet>
                    <FieldLegend className="sr-only">章节检测题目</FieldLegend>
                    <FieldGroup className="gap-7">
                        {check.questions.map((question: LessonQuestion, index) => {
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
                                        </span>
                                    </div>
                                    {question.kind === "multiple_choice" ? (
                                        <div aria-labelledby={questionId} className="flex flex-col gap-2 ps-6" role="group">
                                            {question.options.map((option) => {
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
                                                            onCheckedChange={() => toggleAnswer(question.id, option.id)}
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
                                                setAnswers((current) => ({ ...current, [question.id]: value }))
                                            }
                                            value={typeof answers[question.id] === "string" ? answers[question.id] : ""}>
                                            {question.options.map((option) => {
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
                {state.error ? (
                    <Alert role="alert" variant="destructive">
                        <AlertDescription>答案暂时无法提交，请检查网络后重试。</AlertDescription>
                    </Alert>
                ) : null}
                {state.result ? (
                    <Alert role="status" aria-live="polite">
                        <AlertDescription>
                            <span className="font-semibold">本次得分：{state.result.score}%</span>
                            <span className="ms-2">{state.result.passed ? "检测通过" : "未通过，可以修改答案后重试。"}</span>
                        </AlertDescription>
                    </Alert>
                ) : null}
                <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                    {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                    {pending ? "正在提交…" : "提交答案"}
                </Button>
            </FieldGroup>
        </form>
    );
}
