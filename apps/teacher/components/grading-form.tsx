"use client";

import { LoaderCircle, Save } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import { gradeSubmissionAction } from "@/app/actions/teaching";
import { messages } from "@/lib/messages";

type Copy = (typeof messages)["zh-CN"];
type Criterion = { id: string; label: string; max_score: number };

export function GradeSubmissionForm({
    submissionId,
    rubric,
    autoScore,
    autoWeight,
    manualWeight,
    passingScore,
    copy,
}: {
    submissionId: string;
    rubric: { criteria: Criterion[] };
    autoScore: number;
    autoWeight: number;
    manualWeight: number;
    passingScore: number;
    copy: Copy;
}) {
    const [state, action, pending] = useActionState(gradeSubmissionAction, {});
    const [scores, setScores] = useState<Record<string, number>>(() =>
        Object.fromEntries(rubric.criteria.map((criterion) => [criterion.id, 0]))
    );
    const [comments, setComments] = useState<Record<string, string>>(() =>
        Object.fromEntries(rubric.criteria.map((criterion) => [criterion.id, ""]))
    );
    const manualScore = useMemo(() => Object.values(scores).reduce((sum, score) => sum + score, 0), [scores]);
    const rubricScores = Object.fromEntries(
        rubric.criteria.map((criterion) => [
            criterion.id,
            { score: scores[criterion.id] ?? 0, comment: comments[criterion.id] ?? "" },
        ])
    );
    const finalScore = Math.round(autoScore * autoWeight + manualScore * manualWeight) / 100;

    return (
        <form action={action} className="flex flex-col gap-4 border-t border-border pt-5">
            <input name="submissionId" type="hidden" value={submissionId} />
            <input name="manualScore" type="hidden" value={manualScore} />
            <input name="rubric" type="hidden" value={JSON.stringify(rubricScores)} />
            <p className="text-sm leading-6 text-muted-foreground">
                {copy.gradingPage.formula
                    .replace("{autoScore}", String(autoScore))
                    .replace("{autoWeight}", String(autoWeight))
                    .replace("{manualWeight}", String(manualWeight))}
                <br />
                {copy.gradingPage.total}: {finalScore} · {copy.coursesPage.taskForm.passingScore}: {passingScore}
            </p>
            <fieldset className="flex flex-col gap-4">
                <legend className="mb-2 text-sm font-semibold">{copy.gradingPage.rubric}</legend>
                {rubric.criteria.map((criterion) => (
                    <div
                        className="grid gap-2 border-t border-border pt-3 sm:grid-cols-[minmax(10rem,1fr)_8rem]"
                        key={criterion.id}>
                        <label className="flex flex-col gap-2 text-sm font-medium" htmlFor={`rubric-${criterion.id}`}>
                            {criterion.label} · {criterion.max_score}
                            <input
                                aria-label={`${criterion.label} comment`}
                                className="min-h-10 rounded-md border border-input bg-background px-3 text-sm font-normal"
                                maxLength={2000}
                                onChange={(event) =>
                                    setComments((current) => ({ ...current, [criterion.id]: event.target.value }))
                                }
                                placeholder={copy.gradingPage.feedback}
                                value={comments[criterion.id] ?? ""}
                            />
                        </label>
                        <input
                            aria-label={`${criterion.label}: ${copy.gradingPage.manualScore}`}
                            className="min-h-11 rounded-md border border-input bg-background px-3 tabular-nums"
                            id={`rubric-${criterion.id}`}
                            max={criterion.max_score}
                            min="0"
                            onChange={(event) =>
                                setScores((current) => ({ ...current, [criterion.id]: Number(event.target.value) || 0 }))
                            }
                            step="0.01"
                            type="number"
                            value={scores[criterion.id] ?? 0}
                        />
                    </div>
                ))}
            </fieldset>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.gradingPage.feedback}
                <textarea
                    className="min-h-28 rounded-md border border-input bg-background px-3 py-2 leading-6 font-normal"
                    maxLength={10000}
                    name="feedback"
                />
            </label>
            <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-medium">{copy.gradingPage.decision}</legend>
                <label className="flex min-h-10 items-center gap-3 text-sm">
                    <input className="size-4 accent-primary" name="decision" required type="radio" value="passed" />
                    {copy.gradingPage.passed}
                </label>
                <label className="flex min-h-10 items-center gap-3 text-sm">
                    <input className="size-4 accent-primary" name="decision" required type="radio" value="needs_revision" />
                    {copy.gradingPage.needsRevision}
                </label>
            </fieldset>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.gradingPage.reason}
                <textarea
                    className="min-h-20 rounded-md border border-input bg-background px-3 py-2 font-normal"
                    maxLength={1000}
                    name="reason"
                />
            </label>
            {state.status === "saved" ? (
                <p aria-live="polite" className="text-sm text-primary" role="status">
                    {copy.gradingPage.saved}
                </p>
            ) : null}
            {state.status === "error" ? (
                <p className="text-sm text-destructive" role="alert">
                    {copy.gradingPage.error}
                </p>
            ) : null}
            <button
                className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70"
                disabled={pending}
                type="submit">
                {pending ? (
                    <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                ) : (
                    <Save aria-hidden="true" className="size-4" />
                )}
                {pending ? copy.common.saving : copy.gradingPage.save}
            </button>
        </form>
    );
}
