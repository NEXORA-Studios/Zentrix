"use client";

import { Field, FieldGroup, FieldLegend, FieldSet, FieldLabel } from "@zentrix/ui/components/field";
import { RadioGroup, RadioGroupItem } from "@zentrix/ui/components/radio-group";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Input } from "@zentrix/ui/components/input";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Textarea } from "@zentrix/ui/components/textarea";
import { Save } from "lucide-react";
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
        <form action={action}>
            <FieldGroup className="flex flex-col gap-4 border-t border-border pt-5">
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
                <FieldSet className="flex flex-col gap-4">
                    <FieldLegend className="mb-2 text-sm font-semibold">{copy.gradingPage.rubric}</FieldLegend>
                    {rubric.criteria.map((criterion) => (
                        <div
                            className="grid gap-2 border-t border-border pt-3 sm:grid-cols-[minmax(10rem,1fr)_8rem]"
                            key={criterion.id}>
                            <Field>
                                <FieldLabel htmlFor={`rubric-comment-${criterion.id}`}>
                                    {criterion.label} · {criterion.max_score}
                                </FieldLabel>
                                <Input
                                    aria-label={`${criterion.label} comment`}
                                    className="min-h-10"
                                    id={`rubric-comment-${criterion.id}`}
                                    maxLength={2000}
                                    onChange={(event) =>
                                        setComments((current) => ({ ...current, [criterion.id]: event.target.value }))
                                    }
                                    placeholder={copy.gradingPage.feedback}
                                    value={comments[criterion.id] ?? ""}
                                />
                            </Field>
                            <Field>
                                <FieldLabel htmlFor={`rubric-${criterion.id}`}>{copy.gradingPage.manualScore}</FieldLabel>
                                <Input
                                    aria-label={`${criterion.label}: ${copy.gradingPage.manualScore}`}
                                    className="min-h-11 tabular-nums"
                                    id={`rubric-${criterion.id}`}
                                    max={criterion.max_score}
                                    min="0"
                                    onChange={(event) =>
                                        setScores((current) => ({
                                            ...current,
                                            [criterion.id]: Number(event.target.value) || 0,
                                        }))
                                    }
                                    step="0.01"
                                    type="number"
                                    value={scores[criterion.id] ?? 0}
                                />
                            </Field>
                        </div>
                    ))}
                </FieldSet>
                <Field>
                    <FieldLabel htmlFor="grading-feedback">{copy.gradingPage.feedback}</FieldLabel>
                    <Textarea className="min-h-28" id="grading-feedback" maxLength={10000} name="feedback" />
                </Field>
                <FieldSet className="flex flex-col gap-2">
                    <FieldLegend className="mb-1 text-sm font-medium">{copy.gradingPage.decision}</FieldLegend>
                    <RadioGroup name="decision" required aria-label={copy.gradingPage.decision}>
                        <FieldLabel htmlFor="decision-passed" className="min-h-10">
                            <RadioGroupItem id="decision-passed" value="passed" />
                            {copy.gradingPage.passed}
                        </FieldLabel>
                        <FieldLabel htmlFor="decision-revision" className="min-h-10">
                            <RadioGroupItem id="decision-revision" value="needs_revision" />
                            {copy.gradingPage.needsRevision}
                        </FieldLabel>
                    </RadioGroup>
                </FieldSet>
                <Field>
                    <FieldLabel htmlFor="grading-reason">{copy.gradingPage.reason}</FieldLabel>
                    <Textarea className="min-h-20" id="grading-reason" maxLength={1000} name="reason" />
                </Field>
                {state.status === "saved" ? (
                    <Alert role="status" aria-live="polite">
                        <AlertDescription>{copy.gradingPage.saved}</AlertDescription>
                    </Alert>
                ) : null}
                {state.status === "error" ? (
                    <Alert variant="destructive" role="alert">
                        <AlertDescription>{copy.gradingPage.error}</AlertDescription>
                    </Alert>
                ) : null}
                <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? copy.common.saving : copy.gradingPage.save}
                </Button>
            </FieldGroup>
        </form>
    );
}
