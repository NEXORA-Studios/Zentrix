"use client";

import { useActionState } from "react";
import { reviewCourseAction, setCourseStatusAction, setOfferingStatusAction } from "@/app/actions/courses";

type Copy = (typeof import("@/lib/messages").messages)["zh-CN"];

export function ReviewCourseForm({ versionId, copy }: { versionId: string; copy: Copy }) {
    const [state, action, pending] = useActionState(reviewCourseAction, {} as { status?: "saved" | "error" });
    return (
        <form action={action} className="flex flex-col gap-3 border-t border-border pt-4">
            <input name="versionId" type="hidden" value={versionId} />
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.courses.reason}
                <textarea
                    className="min-h-20 rounded-md border border-input bg-background px-3 py-2 font-normal"
                    maxLength={1000}
                    name="reason"
                />
            </label>
            {state.status === "error" ? (
                <p className="text-sm text-destructive" role="alert">
                    {copy.common.failed}
                </p>
            ) : null}
            {state.status === "saved" ? (
                <p aria-live="polite" className="text-sm text-primary" role="status">
                    {copy.common.saved}
                </p>
            ) : null}
            <div className="flex flex-wrap gap-3">
                <button
                    className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                    disabled={pending}
                    name="action"
                    type="submit"
                    value="approve">
                    {pending ? copy.common.saving : copy.courses.approve}
                </button>
                <button
                    className="min-h-11 rounded-md border border-border bg-card px-4 text-sm font-semibold text-destructive hover:bg-destructive/5 disabled:opacity-60"
                    disabled={pending}
                    name="action"
                    type="submit"
                    value="return">
                    {copy.courses.return}
                </button>
            </div>
        </form>
    );
}

export function CourseStatusForm({ courseId, currentStatus, copy }: { courseId: string; currentStatus: string; copy: Copy }) {
    const [state, action, pending] = useActionState(setCourseStatusAction, {} as { status?: "saved" | "error" });
    const nextStatus = currentStatus === "withdrawn" ? "published" : "withdrawn";
    return (
        <details className="max-w-xl border-t border-border pt-4">
            <summary className="inline-flex min-h-10 cursor-pointer items-center rounded-md px-3 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                {nextStatus === "withdrawn" ? copy.courses.withdraw : copy.courses.republish}
            </summary>
            <form action={action} className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
                <input name="courseId" type="hidden" value={courseId} />
                <input name="status" type="hidden" value={nextStatus} />
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.courses.reason}
                    <textarea
                        className="min-h-16 rounded-md border border-input bg-background px-3 py-2 font-normal"
                        maxLength={1000}
                        name="reason"
                        required
                    />
                </label>
                {state.status === "error" ? (
                    <p className="text-sm text-destructive" role="alert">
                        {copy.common.failed}
                    </p>
                ) : null}
                <button
                    className="min-h-10 w-fit rounded-md border border-border bg-card px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"
                    disabled={pending}
                    type="submit">
                    {pending ? copy.common.saving : nextStatus === "withdrawn" ? copy.courses.withdraw : copy.courses.republish}
                </button>
            </form>
        </details>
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
        <details className="max-w-xl border-t border-border pt-3">
            <summary className="inline-flex min-h-10 cursor-pointer items-center rounded-md px-3 text-sm font-semibold text-destructive hover:bg-destructive/5 focus-visible:outline-2 focus-visible:outline-ring">
                {nextStatus === "disabled" ? copy.courses.disableOffering : copy.courses.restoreOffering}
            </summary>
            <form action={action} className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
                <input name="offeringId" type="hidden" value={offeringId} />
                <input name="status" type="hidden" value={nextStatus} />
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.courses.reason}
                    <textarea
                        className="min-h-16 rounded-md border border-input bg-background px-3 py-2 font-normal"
                        maxLength={1000}
                        name="reason"
                        required
                    />
                </label>
                {state.status === "error" ? (
                    <p className="text-sm text-destructive" role="alert">
                        {copy.common.failed}
                    </p>
                ) : null}
                <button
                    className="min-h-10 w-fit rounded-md border border-border bg-card px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"
                    disabled={pending}
                    type="submit">
                    {pending
                        ? copy.common.saving
                        : nextStatus === "disabled"
                          ? copy.courses.disableOffering
                          : copy.courses.restoreOffering}
                </button>
            </form>
        </details>
    );
}
