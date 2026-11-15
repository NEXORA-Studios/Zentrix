"use client";

import { useActionState } from "react";
import { setAccountStatusAction } from "@/app/actions/administration";

type Copy = (typeof import("@/lib/messages").messages)["zh-CN"];

export function AccountStatusForm({ userId, isActive, copy }: { userId: string; isActive: boolean; copy: Copy }) {
    const [state, action, pending] = useActionState(setAccountStatusAction, {} as { status?: "saved" | "error" });
    const nextStatus = isActive ? "disabled" : "active";
    return (
        <details className="max-w-lg">
            <summary
                className={`inline-flex min-h-10 cursor-pointer items-center rounded-md px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring ${isActive ? "text-destructive hover:bg-destructive/5" : "text-primary hover:bg-muted"}`}>
                {isActive ? copy.users.disable : copy.users.enable}
            </summary>
            <form action={action} className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
                <input name="userId" type="hidden" value={userId} />
                <input name="status" type="hidden" value={nextStatus} />
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.users.reason}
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
                    className="inline-flex min-h-10 w-fit items-center rounded-md border border-border bg-card px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"
                    disabled={pending}
                    type="submit">
                    {pending ? copy.common.saving : isActive ? copy.users.disable : copy.users.enable}
                </button>
            </form>
        </details>
    );
}
