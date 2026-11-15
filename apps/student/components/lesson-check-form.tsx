"use client";

import { LoaderCircle } from "lucide-react";
import { useActionState, useState } from "react";
import { submitCheckAction, type CheckState } from "@/app/actions/lesson-check";

type Question = {
    id: string;
    kind: "single_choice" | "multiple_choice" | "boolean";
    points: number;
    prompt: React.ReactNode;
    options: { id: string; label: string }[];
};

type Copy = {
    submitAnswers: string;
    checking: string;
    score: string;
    passed: string;
    retry: string;
    error: string;
};

export function LessonCheckForm({
    offeringId,
    checkId,
    lessonPath,
    questions,
    copy,
}: {
    offeringId: string;
    checkId: string;
    lessonPath: string;
    questions: Question[];
    copy: Copy;
}) {
    const [state, action, pending] = useActionState(submitCheckAction, {});
    const [answers, setAnswers] = useState<Record<string, string | string[]>>({});

    function toggleMultiple(questionId: string, optionId: string) {
        const selected = new Set(Array.isArray(answers[questionId]) ? answers[questionId] : []);
        if (selected.has(optionId)) selected.delete(optionId);
        else selected.add(optionId);
        setAnswers((current) => ({ ...current, [questionId]: [...selected] }));
    }

    return (
        <form action={action} className="flex flex-col gap-6">
            <input name="offeringId" type="hidden" value={offeringId} />
            <input name="checkId" type="hidden" value={checkId} />
            <input name="lessonPath" type="hidden" value={lessonPath} />
            <input name="answers" type="hidden" value={JSON.stringify(answers)} />
            <fieldset className="flex flex-col gap-6">
                <legend className="sr-only">{copy.submitAnswers}</legend>
                {questions.map((question, index) => (
                    <div className="flex flex-col gap-3" key={question.id}>
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 gap-2 font-medium">
                                <span className="shrink-0 text-muted-foreground tabular-nums">{index + 1}.</span>
                                <span>{question.prompt}</span>
                            </div>
                            <span className="shrink-0 text-xs text-muted-foreground">{question.points}</span>
                        </div>
                        <div className="grid gap-2 pl-6">
                            {question.options.map((option) => {
                                const selected = answers[question.id];
                                const checked =
                                    question.kind === "multiple_choice"
                                        ? Array.isArray(selected) && selected.includes(option.id)
                                        : selected === option.id;
                                const type = question.kind === "multiple_choice" ? "checkbox" : "radio";
                                return (
                                    <label
                                        className="flex min-h-11 items-center gap-3 rounded-md border border-border px-3 py-2 hover:bg-muted/60"
                                        key={option.id}>
                                        <input
                                            checked={checked}
                                            className="size-4 accent-primary"
                                            name={`question-${question.id}`}
                                            onChange={() =>
                                                question.kind === "multiple_choice"
                                                    ? toggleMultiple(question.id, option.id)
                                                    : setAnswers((current) => ({ ...current, [question.id]: option.id }))
                                            }
                                            type={type}
                                            value={option.id}
                                        />
                                        <span className="text-sm leading-6">{option.label}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </fieldset>
            {state.error ? (
                <p className="text-sm text-destructive" role="alert">
                    {copy.error}
                </p>
            ) : null}
            {state.result ? (
                <p aria-live="polite" className="rounded-md border border-border bg-muted px-4 py-3 text-sm" role="status">
                    <span className="font-semibold">
                        {copy.score}: {state.result.score}%
                    </span>
                    <span className="ml-2">{state.result.passed ? copy.passed : copy.retry}</span>
                </p>
            ) : null}
            <button
                className="inline-flex min-h-11 w-fit items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-70"
                disabled={pending}
                type="submit">
                {pending ? <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" /> : null}
                {pending ? copy.checking : copy.submitAnswers}
            </button>
        </form>
    );
}
