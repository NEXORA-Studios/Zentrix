"use client";

import { useActionState, useId, useMemo, useState } from "react";
import { AlertTriangle, ClipboardCheck } from "lucide-react";

import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { RadioGroup, RadioGroupItem } from "@zentrix/package-shadcn_ui/components/radio-group";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { Textarea } from "@zentrix/package-shadcn_ui/components/textarea";
import { gradeSubmissionAction } from "@/app/actions/teaching";

type Criterion = { id: string; label: string; maxScore: number };

function parseCriteria(value: unknown): Criterion[] {
    if (!value || typeof value !== "object") return [];
    const criteria = (value as { criteria?: unknown }).criteria;
    if (!Array.isArray(criteria)) return [];
    return criteria.flatMap((raw, index) => {
        if (!raw || typeof raw !== "object") return [];
        const item = raw as { id?: unknown; label?: unknown; max_score?: unknown; maxScore?: unknown };
        const id = typeof item.id === "string" && item.id ? item.id : `criterion-${index + 1}`;
        const label = typeof item.label === "string" && item.label ? item.label : id;
        const maxScore = Number(item.max_score ?? item.maxScore);
        if (!Number.isFinite(maxScore) || maxScore <= 0) return [];
        return [{ id, label, maxScore }];
    });
}

const round = (value: number) => Math.round(value * 100) / 100;

export function GradeSubmissionForm({
    submissionId,
    rubric,
    autoScore,
    autoWeight,
    manualWeight,
    passingScore,
    hasExistingGrade,
}: {
    submissionId: string;
    rubric: unknown;
    autoScore: number | null;
    autoWeight: number;
    manualWeight: number;
    passingScore: number;
    hasExistingGrade: boolean;
}) {
    const fieldId = useId();
    const criteria = useMemo(() => parseCriteria(rubric), [rubric]);
    const [state, action, pending] = useActionState(gradeSubmissionAction, {});
    const [scores, setScores] = useState<Record<string, string>>(() =>
        Object.fromEntries(criteria.map((criterion) => [criterion.id, ""]))
    );
    const [comments, setComments] = useState<Record<string, string>>({});
    const [decision, setDecision] = useState<"passed" | "needs_revision">("passed");

    const manualScoreByCriterion = useMemo(
        () =>
            Object.fromEntries(
                criteria.map((criterion) => [
                    criterion.id,
                    Math.min(criterion.maxScore, Math.max(0, round(Number(scores[criterion.id]) || 0))),
                ])
            ) as Record<string, number>,
        [criteria, scores]
    );
    const manualScore = round(criteria.reduce((total, criterion) => total + (manualScoreByCriterion[criterion.id] ?? 0), 0));
    const totalScore = autoScore === null ? null : round((autoScore * autoWeight + manualScore * manualWeight) / 100);
    const complete = criteria.every((criterion) => {
        const value = Number(scores[criterion.id]);
        return Number.isFinite(value) && value >= 0 && value <= criterion.maxScore;
    });

    const rubricPayload = useMemo(
        () =>
            Object.fromEntries(
                criteria.map((criterion) => [
                    criterion.id,
                    {
                        score: manualScoreByCriterion[criterion.id] ?? 0,
                        comment: comments[criterion.id] ?? "",
                    },
                ])
            ),
        [criteria, manualScoreByCriterion, comments]
    );

    if (criteria.length === 0) {
        return (
            <ToastAlert variant="destructive" role="alert">
                <AlertTriangle aria-hidden="true" />
                <AlertDescription>此实训的评分量规暂不可用，无法提交评分。请先修复任务的评分量规配置。</AlertDescription>
            </ToastAlert>
        );
    }

    return (
        <form action={action}>
            <FieldGroup className="gap-6">
                <input name="submissionId" type="hidden" value={submissionId} />
                <input name="rubric" type="hidden" value={JSON.stringify(rubricPayload)} />
                <input name="manualScore" type="hidden" value={String(manualScore)} />

                <FieldSet className="gap-4">
                    <FieldLegend variant="label">评分量规</FieldLegend>
                    <div className="flex flex-col divide-y divide-border border-y">
                        {criteria.map((criterion) => (
                            <div className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_7rem]" key={criterion.id}>
                                <div className="flex flex-col gap-2">
                                    <p className="text-sm font-medium">
                                        {criterion.label}
                                        <span className="ms-2 text-xs font-normal text-muted-foreground">
                                            满分 {criterion.maxScore}
                                        </span>
                                    </p>
                                    <Input
                                        aria-label={`${criterion.label}评语`}
                                        className="min-h-11"
                                        maxLength={2000}
                                        onChange={(event) =>
                                            setComments((current) => ({ ...current, [criterion.id]: event.target.value }))
                                        }
                                        placeholder="可选：说明该维度的表现。"
                                        value={comments[criterion.id] ?? ""}
                                    />
                                </div>
                                <Field data-invalid={Number(scores[criterion.id]) > criterion.maxScore || undefined}>
                                    <FieldLabel htmlFor={`${fieldId}-${criterion.id}`}>得分</FieldLabel>
                                    <Input
                                        aria-invalid={Number(scores[criterion.id]) > criterion.maxScore || undefined}
                                        className="min-h-11 tabular-nums"
                                        id={`${fieldId}-${criterion.id}`}
                                        max={criterion.maxScore}
                                        min={0}
                                        onChange={(event) =>
                                            setScores((current) => ({ ...current, [criterion.id]: event.target.value }))
                                        }
                                        required
                                        step="0.5"
                                        type="number"
                                        value={scores[criterion.id] ?? ""}
                                    />
                                </Field>
                            </div>
                        ))}
                    </div>
                </FieldSet>

                <div className="grid gap-3 rounded-lg border bg-muted/40 p-4 text-sm sm:grid-cols-3">
                    <div className="flex flex-col gap-0.5">
                        <span className="text-muted-foreground">教师评分</span>
                        <span className="text-lg font-semibold tabular-nums">{manualScore}</span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                        <span className="text-muted-foreground">自动测试</span>
                        <span className="text-lg font-semibold tabular-nums">{autoScore === null ? "—" : `${autoScore}%`}</span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                        <span className="text-muted-foreground">最终得分</span>
                        <span className="text-lg font-semibold tabular-nums">
                            {totalScore === null ? "—" : totalScore}
                            <span className="ms-1 text-xs font-normal text-muted-foreground">（通过 {passingScore}）</span>
                        </span>
                    </div>
                    <p className="text-xs text-muted-foreground sm:col-span-3">
                        计算方式：自动测试 {autoScore === null ? "—" : `${autoScore}%`} × {autoWeight}% + 教师评分 {manualScore}{" "}
                        × {manualWeight}%
                    </p>
                </div>

                <Field>
                    <FieldLabel htmlFor={`${fieldId}-feedback`}>教师评语</FieldLabel>
                    <Textarea
                        className="min-h-28"
                        id={`${fieldId}-feedback`}
                        maxLength={10000}
                        name="feedback"
                        placeholder="指出做得好与需要改进的地方，帮助学员继续练习。"
                    />
                </Field>

                <FieldSet>
                    <FieldLegend variant="label">最终审核</FieldLegend>
                    <RadioGroup
                        className="gap-2"
                        name="decision"
                        onValueChange={(value) => setDecision(value as "passed" | "needs_revision")}
                        value={decision}>
                        <FieldLabel className="min-h-11 rounded-md border px-3" htmlFor={`${fieldId}-passed`}>
                            <RadioGroupItem id={`${fieldId}-passed`} value="passed" />
                            <span>审核通过</span>
                        </FieldLabel>
                        <FieldLabel className="min-h-11 rounded-md border px-3" htmlFor={`${fieldId}-revision`}>
                            <RadioGroupItem id={`${fieldId}-revision`} value="needs_revision" />
                            <span>需要修改（退回给学员重做）</span>
                        </FieldLabel>
                    </RadioGroup>
                </FieldSet>

                <Field>
                    <FieldLabel htmlFor={`${fieldId}-reason`}>
                        {decision === "needs_revision" || hasExistingGrade ? "改分或退回原因（必填）" : "操作原因（可选）"}
                    </FieldLabel>
                    <Textarea
                        className="min-h-20"
                        id={`${fieldId}-reason`}
                        maxLength={2000}
                        name="reason"
                        required={decision === "needs_revision" || hasExistingGrade}
                    />
                    <FieldDescription>退回修改或修改已有评分时必须说明原因，记录会进入审计日志。</FieldDescription>
                </Field>

                {state.status === "error" ? (
                    <ToastAlert role="alert" variant="destructive">
                        <AlertTriangle aria-hidden="true" />
                        <AlertDescription>
                            评分未保存，请检查分数和说明：各维度得分不得超过满分，退回修改需填写原因。
                        </AlertDescription>
                    </ToastAlert>
                ) : state.status === "saved" ? (
                    <ToastAlert role="status">
                        <AlertDescription>评分已记录。</AlertDescription>
                    </ToastAlert>
                ) : null}

                <Button className="min-h-11 w-fit" disabled={pending || !complete} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <ClipboardCheck aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在保存…" : "保存评分与反馈"}
                </Button>
            </FieldGroup>
        </form>
    );
}
