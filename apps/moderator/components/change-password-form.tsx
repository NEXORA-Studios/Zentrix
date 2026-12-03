"use client";

import { Field, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Input } from "@zentrix/ui/components/input";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { changePasswordAction } from "@/app/actions/auth";

export function ChangePasswordForm() {
    const t = useTranslations();
    const [state, action, pending] = useActionState(
        changePasswordAction,
        {} as { errorCode?: "mismatch" | "invalid" | "failed" }
    );
    return (
        <form action={action}>
            <FieldGroup className="flex flex-col gap-5">
                <Field>
                    <FieldLabel htmlFor="new-password">{t("changePassword.newPassword")}</FieldLabel>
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
                    <FieldLabel htmlFor="confirm-password">{t("changePassword.confirmPassword")}</FieldLabel>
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
                        <AlertDescription>{t(`changePassword.errors.${state.errorCode}`)}</AlertDescription>
                    </Alert>
                ) : null}
                <Button className="min-h-11" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? t("changePassword.pending") : t("changePassword.submit")}
                </Button>
            </FieldGroup>
        </form>
    );
}
