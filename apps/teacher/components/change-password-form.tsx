"use client";

import { LoaderCircle, Save } from "lucide-react";
import { useActionState } from "react";
import { changePasswordAction, type ChangePasswordState } from "@/app/actions/auth";

type Copy = {
    newPassword: string;
    confirmPassword: string;
    submit: string;
    pending: string;
    errors: Record<NonNullable<ChangePasswordState["errorCode"]>, string>;
};

export function ChangePasswordForm({ copy }: { copy: Copy }) {
    const [state, action, pending] = useActionState(changePasswordAction, {});
    return (
        <form action={action} className="flex flex-col gap-5">
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.newPassword}
                <input
                    autoComplete="new-password"
                    className="min-h-11 rounded-md border border-input bg-background px-3 text-base font-normal"
                    maxLength={256}
                    minLength={8}
                    name="password"
                    required
                    type="password"
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.confirmPassword}
                <input
                    autoComplete="new-password"
                    className="min-h-11 rounded-md border border-input bg-background px-3 text-base font-normal"
                    maxLength={256}
                    minLength={8}
                    name="confirmation"
                    required
                    type="password"
                />
            </label>
            {state.errorCode ? (
                <p className="text-sm text-destructive" role="alert">
                    {copy.errors[state.errorCode]}
                </p>
            ) : null}
            <button
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-70"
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
