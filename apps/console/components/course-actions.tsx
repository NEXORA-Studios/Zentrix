"use client";

import { useActionState, useId, useState } from "react";
import { ArrowRight, Check, RotateCcw, ShieldOff, ShieldCheck } from "lucide-react";

import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { Textarea } from "@zentrix/package-shadcn_ui/components/textarea";
import { StatusNotice } from "@/components/form-status";
import { reviewCourseAction, setCourseStatusAction, setOfferingStatusAction } from "@/app/actions/courses";

export function ReviewCourseForm({ versionId }: { versionId: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(reviewCourseAction, {});
    const [reason, setReason] = useState("");

    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <input name="versionId" type="hidden" value={versionId} />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-review-reason`}>审核意见或操作原因</FieldLabel>
                    <Textarea
                        className="min-h-24"
                        id={`${fieldId}-review-reason`}
                        maxLength={2000}
                        name="reason"
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="退回修改时必须说明需要调整的内容。"
                        value={reason}
                    />
                    <FieldDescription>审核动作与原因会记录到审计日志，并展示给课程作者。</FieldDescription>
                </Field>
                <div className="flex flex-wrap items-center gap-3">
                    <Button className="min-h-11" disabled={pending} name="action" type="submit" value="approve">
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" />
                        ) : (
                            <Check aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? "正在处理…" : "审核通过并发布"}
                    </Button>
                    <Button
                        className="min-h-11"
                        disabled={pending || reason.trim().length === 0}
                        name="action"
                        type="submit"
                        value="return"
                        variant="outline">
                        <RotateCcw aria-hidden="true" data-icon="inline-start" />
                        退回修改
                    </Button>
                </div>
                {reason.trim().length === 0 ? <p className="text-xs text-muted-foreground">退回修改需要先填写原因。</p> : null}
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

export function CourseStatusForm({ courseId, status }: { courseId: string; status: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(setCourseStatusAction, {});
    const withdrawing = status !== "withdrawn";

    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="courseId" type="hidden" value={courseId} />
                <input name="status" type="hidden" value={withdrawing ? "withdrawn" : "published"} />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-course-reason`}>操作原因</FieldLabel>
                    <Textarea
                        className="min-h-20"
                        id={`${fieldId}-course-reason`}
                        maxLength={2000}
                        name="reason"
                        placeholder={withdrawing ? "说明下架原因与影响范围。" : "说明恢复发布的原因。"}
                        required
                    />
                </Field>
                <Button
                    className="min-h-11 w-fit"
                    disabled={pending}
                    type="submit"
                    variant={withdrawing ? "destructive" : "outline"}>
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : withdrawing ? (
                        <ShieldOff aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <ShieldCheck aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在提交…" : withdrawing ? "课程下架" : "恢复课程"}
                </Button>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

export function OfferingStatusForm({ offeringId, status }: { offeringId: string; status: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(setOfferingStatusAction, {});
    const disabling = status !== "disabled";

    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="offeringId" type="hidden" value={offeringId} />
                <input name="status" type="hidden" value={disabling ? "disabled" : "active"} />
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-offering-reason`}>操作原因</FieldLabel>
                    <Textarea
                        className="min-h-20"
                        id={`${fieldId}-offering-reason`}
                        maxLength={2000}
                        name="reason"
                        placeholder={disabling ? "说明紧急禁用原因。" : "说明恢复访问的原因。"}
                        required
                    />
                    <FieldDescription>禁用一个班级安排会立即停止其正在运行的自动测试，并标记为平台故障。</FieldDescription>
                </Field>
                <Button
                    className="min-h-11 w-fit"
                    disabled={pending}
                    type="submit"
                    variant={disabling ? "destructive" : "outline"}>
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : disabling ? (
                        <ShieldOff aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <ArrowRight aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在提交…" : disabling ? "紧急禁用" : "恢复访问"}
                </Button>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}
