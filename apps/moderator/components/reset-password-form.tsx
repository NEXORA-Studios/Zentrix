"use client";

import { useActionState } from "react";
import { resetPasswordAction } from "@/app/actions/administration";

type Copy = (typeof import("@/lib/messages").messages)["zh-CN"];

export function ResetPasswordForm({ userId, copy }: { userId: string; copy: Copy }) {
    const [state, action, pending] = useActionState(
        resetPasswordAction,
        {} as { temporaryPassword?: string; status?: "saved" | "error" }
    );
    return (
        <details className="max-w-lg">
            <summary className="inline-flex min-h-10 cursor-pointer items-center rounded-md px-3 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                {copy.users.passwordReset}
            </summary>
            <form action={action} className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
                <input name="userId" type="hidden" value={userId} />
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
                    {pending ? copy.common.saving : copy.users.passwordReset}
                </button>
                {state.temporaryPassword ? (
                    <p
                        aria-live="polite"
                        className="border-warning/30 rounded-md border bg-muted p-3 text-sm break-all"
                        role="status">
                        <strong>{copy.users.temporaryPassword}:</strong>{" "}
                        <code className="font-mono">{state.temporaryPassword}</code>
                    </p>
                ) : null}
            </form>
        </details>
    );
}
