"use client";

import { LoaderCircle, Save } from "lucide-react";
import { useActionState } from "react";
import { changePasswordAction, type ChangePasswordState } from "@/app/actions/auth";

type Copy = {
    changePassword: {
        newPassword: string;
        confirmPassword: string;
        submit: string;
        pending: string;
        errors: Record<NonNullable<ChangePasswordState["errorCode"]>, string>;
    };
};

export function ChangePasswordForm({ copy }: { copy: Copy }) {
    const [state, action, pending] = useActionState(
        changePasswordAction,
        {} as { errorCode?: "mismatch" | "invalid" | "failed" }
    );
    return (
        <form action={action} className="flex flex-col gap-5">
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.changePassword.newPassword}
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
                {copy.changePassword.confirmPassword}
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
                    {copy.changePassword.errors[state.errorCode]}
                </p>
            ) : null}
            <button
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-70"
                disabled={pending}
                type="submit">
                {pending ? (
                    <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                ) : (
                    <Save aria-hidden="true" className="size-4" />
                )}
                {pending ? copy.changePassword.pending : copy.changePassword.submit}
            </button>
        </form>
    );
}
