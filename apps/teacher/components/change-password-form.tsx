"use client";

import { FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Input } from "@zentrix/ui/components/input";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Save } from "lucide-react";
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
        <form action={action}>
            <FieldGroup className="flex flex-col gap-5">
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.newPassword}
                    <Input
                        autoComplete="new-password"
                        className="min-h-11"
                        maxLength={256}
                        minLength={8}
                        name="password"
                        required
                        type="password"
                    />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.confirmPassword}
                    <Input
                        autoComplete="new-password"
                        className="min-h-11"
                        maxLength={256}
                        minLength={8}
                        name="confirmation"
                        required
                        type="password"
                    />
                </FieldLabel>
                {state.errorCode ? (
                    <Alert variant="destructive" role="alert">
                        <AlertDescription>{copy.errors[state.errorCode]}</AlertDescription>
                    </Alert>
                ) : null}
                <Button className="min-h-11" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? copy.pending : copy.submit}
                </Button>
            </FieldGroup>
        </form>
    );
}
