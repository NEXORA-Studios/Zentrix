"use client";

import { FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Input } from "@zentrix/ui/components/input";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Save } from "lucide-react";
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
        <form action={action}>
            <FieldGroup className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                    <FieldLabel className="text-sm font-medium" htmlFor="new-password">
                        {copy.newPassword}
                    </FieldLabel>
                    <Input
                        autoComplete="new-password"
                        className="min-h-11"
                        id="new-password"
                        maxLength={256}
                        minLength={8}
                        name="password"
                        required
                        type="password"
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <FieldLabel className="text-sm font-medium" htmlFor="confirm-password">
                        {copy.confirmPassword}
                    </FieldLabel>
                    <Input
                        autoComplete="new-password"
                        className="min-h-11"
                        id="confirm-password"
                        maxLength={256}
                        minLength={8}
                        name="confirmation"
                        required
                        type="password"
                    />
                </div>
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
