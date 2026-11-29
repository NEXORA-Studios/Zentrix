"use client";

import { Field, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Input } from "@zentrix/ui/components/input";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Save } from "lucide-react";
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
        <form action={action}>
            <FieldGroup className="flex flex-col gap-5">
                <Field>
                    <FieldLabel htmlFor="new-password">{copy.changePassword.newPassword}</FieldLabel>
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
                </Field>
                <Field>
                    <FieldLabel htmlFor="confirm-password">{copy.changePassword.confirmPassword}</FieldLabel>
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
                </Field>
                {state.errorCode ? (
                    <Alert variant="destructive" role="alert">
                        <AlertDescription>{copy.changePassword.errors[state.errorCode]}</AlertDescription>
                    </Alert>
                ) : null}
                <Button className="min-h-11" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? copy.changePassword.pending : copy.changePassword.submit}
                </Button>
            </FieldGroup>
        </form>
    );
}
