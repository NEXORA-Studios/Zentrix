"use client";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/ui/components/collapsible";
import { Field, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Textarea } from "@zentrix/ui/components/textarea";
import { useActionState } from "react";
import { reviewCourseAction, setCourseStatusAction, setOfferingStatusAction } from "@/app/actions/courses";

type Copy = (typeof import("@/lib/messages").messages)["zh-CN"];

export function ReviewCourseForm({ versionId, copy }: { versionId: string; copy: Copy }) {
    const [state, action, pending] = useActionState(reviewCourseAction, {} as { status?: "saved" | "error" });
    return (
        <form action={action}>
            <FieldGroup className="flex flex-col gap-3 border-t border-border pt-4">
                <Field>
                    <FieldLabel htmlFor={`review-reason-${versionId}`}>{copy.courses.reason}</FieldLabel>
                    <Textarea className="min-h-20" id={`review-reason-${versionId}`} maxLength={1000} name="reason" />
                </Field>
                {state.status === "error" ? (
                    <Alert variant="destructive" role="alert">
                        <AlertDescription>{copy.common.failed}</AlertDescription>
                    </Alert>
                ) : null}
                {state.status === "saved" ? (
                    <Alert role="status" aria-live="polite">
                        <AlertDescription>{copy.common.saved}</AlertDescription>
                    </Alert>
                ) : null}
                <div className="flex flex-wrap gap-3">
                    <Button className="min-h-11" disabled={pending} name="action" type="submit" value="approve">
                        {pending ? copy.common.saving : copy.courses.approve}
                    </Button>
                    <Button
                        variant="destructive"
                        className="min-h-11"
                        disabled={pending}
                        name="action"
                        type="submit"
                        value="return">
                        {copy.courses.return}
                    </Button>
                </div>
            </FieldGroup>
        </form>
    );
}

export function CourseStatusForm({ courseId, currentStatus, copy }: { courseId: string; currentStatus: string; copy: Copy }) {
    const [state, action, pending] = useActionState(setCourseStatusAction, {} as { status?: "saved" | "error" });
    const nextStatus = currentStatus === "withdrawn" ? "published" : "withdrawn";
    return (
        <Collapsible className="max-w-xl border-t border-border pt-4">
            <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
                {nextStatus === "withdrawn" ? copy.courses.withdraw : copy.courses.republish}
            </CollapsibleTrigger>
            <CollapsibleContent keepMounted>
                <form action={action}>
                    <FieldGroup className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
                        <input name="courseId" type="hidden" value={courseId} />
                        <input name="status" type="hidden" value={nextStatus} />
                        <Field>
                            <FieldLabel htmlFor={`course-status-reason-${courseId}`}>{copy.courses.reason}</FieldLabel>
                            <Textarea
                                className="min-h-16"
                                id={`course-status-reason-${courseId}`}
                                maxLength={1000}
                                name="reason"
                                required
                            />
                        </Field>
                        {state.status === "error" ? (
                            <Alert variant="destructive" role="alert">
                                <AlertDescription>{copy.common.failed}</AlertDescription>
                            </Alert>
                        ) : null}
                        <Button variant="outline" className="min-h-10 w-fit" disabled={pending} type="submit">
                            {pending
                                ? copy.common.saving
                                : nextStatus === "withdrawn"
                                  ? copy.courses.withdraw
                                  : copy.courses.republish}
                        </Button>
                    </FieldGroup>
                </form>
            </CollapsibleContent>
        </Collapsible>
    );
}

export function OfferingStatusForm({
    offeringId,
    currentStatus,
    copy,
}: {
    offeringId: string;
    currentStatus: string;
    copy: Copy;
}) {
    const [state, action, pending] = useActionState(setOfferingStatusAction, {} as { status?: "saved" | "error" });
    const nextStatus = currentStatus === "disabled" ? "active" : "disabled";
    return (
        <Collapsible className="max-w-xl border-t border-border pt-3">
            <CollapsibleTrigger render={<Button variant="destructive" className="min-h-10" />}>
                {nextStatus === "disabled" ? copy.courses.disableOffering : copy.courses.restoreOffering}
            </CollapsibleTrigger>
            <CollapsibleContent keepMounted>
                <form action={action}>
                    <FieldGroup className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
                        <input name="offeringId" type="hidden" value={offeringId} />
                        <input name="status" type="hidden" value={nextStatus} />
                        <Field>
                            <FieldLabel htmlFor={`offering-status-reason-${offeringId}`}>{copy.courses.reason}</FieldLabel>
                            <Textarea
                                className="min-h-16"
                                id={`offering-status-reason-${offeringId}`}
                                maxLength={1000}
                                name="reason"
                                required
                            />
                        </Field>
                        {state.status === "error" ? (
                            <Alert variant="destructive" role="alert">
                                <AlertDescription>{copy.common.failed}</AlertDescription>
                            </Alert>
                        ) : null}
                        <Button variant="outline" className="min-h-10 w-fit" disabled={pending} type="submit">
                            {pending
                                ? copy.common.saving
                                : nextStatus === "disabled"
                                  ? copy.courses.disableOffering
                                  : copy.courses.restoreOffering}
                        </Button>
                    </FieldGroup>
                </form>
            </CollapsibleContent>
        </Collapsible>
    );
}
