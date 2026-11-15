"use client";

import { LoaderCircle, Save } from "lucide-react";
import { useActionState } from "react";
import { changePasswordAction, type ChangePasswordState } from "@/app/actions/change-password";

type ChangePasswordCopy = {
    newPassword: string;
    confirmPassword: string;
    submit: string;
    pending: string;
    errors: Record<NonNullable<ChangePasswordState["errorCode"]>, string>;
};

export function ChangePasswordForm({ copy }: { copy: ChangePasswordCopy }) {
    const [state, action, pending] = useActionState(changePasswordAction, {});

    return (
        <form action={action} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
                <label className="text-sm font-medium" htmlFor="new-password">
                    {copy.newPassword}
                </label>
                <input
                    autoComplete="new-password"
                    className="min-h-11 rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    id="new-password"
                    maxLength={256}
                    minLength={8}
                    name="password"
                    required
                    type="password"
                />
            </div>
            <div className="flex flex-col gap-2">
                <label className="text-sm font-medium" htmlFor="confirm-password">
                    {copy.confirmPassword}
                </label>
                <input
                    autoComplete="new-password"
                    className="min-h-11 rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    id="confirm-password"
                    maxLength={256}
                    minLength={8}
                    name="confirmation"
                    required
                    type="password"
                />
            </div>
            {state.errorCode ? (
                <p className="text-sm font-medium text-destructive" role="alert">
                    {copy.errors[state.errorCode]}
                </p>
            ) : null}
            <button
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-70"
                disabled={pending}
                type="submit">
                {pending ? (
                    <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                ) : (
                    <Save aria-hidden="true" className="size-4" />
                )}
                {pending ? copy.pending : copy.submit}
            </button>
        </form>
    );
}
