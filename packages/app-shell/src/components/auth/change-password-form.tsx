"use client";

import { useActionState } from "react";

import { AuthPasswordInput } from "./auth-password-input";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Spinner } from "@zentrix/ui/components/spinner";
export type ChangePasswordFormState = { errorCode?: "mismatch" | "invalid" | "failed" };

const errorCopy: Record<NonNullable<ChangePasswordFormState["errorCode"]>, string> = {
    mismatch: "两次输入的密码不一致。",
    invalid: "密码长度需为 8–256 位。",
    failed: "密码更新失败，请稍后重试。",
};

export function ChangePasswordForm({
    action: changePasswordAction,
}: {
    action: (previous: ChangePasswordFormState, data: FormData) => Promise<ChangePasswordFormState>;
}) {
    const [state, action, pending] = useActionState(changePasswordAction, {});

    return (
        <form action={action} aria-busy={pending}>
            <FieldGroup>
                <Field data-invalid={state.errorCode === "invalid" || undefined}>
                    <FieldLabel htmlFor="new-password">新密码</FieldLabel>
                    <AuthPasswordInput
                        aria-describedby={state.errorCode === "invalid" ? "password-error" : "password-hint"}
                        aria-invalid={state.errorCode === "invalid" || undefined}
                        autoComplete="new-password"
                        id="new-password"
                        maxLength={256}
                        minLength={8}
                        name="password"
                        required
                    />
                </Field>
                <Field data-invalid={state.errorCode === "mismatch" || undefined}>
                    <FieldLabel htmlFor="confirm-password">确认新密码</FieldLabel>
                    <AuthPasswordInput
                        aria-describedby={state.errorCode === "mismatch" ? "password-error" : "password-hint"}
                        aria-invalid={state.errorCode === "mismatch" || undefined}
                        autoComplete="new-password"
                        id="confirm-password"
                        maxLength={256}
                        minLength={8}
                        name="confirmation"
                        required
                    />
                </Field>
                <FieldDescription id="password-hint">请设置至少 8 位的新密码。请勿使用容易猜到的密码。</FieldDescription>
                {state.errorCode ? (
                    <Alert id="password-error" role="alert" variant="destructive">
                        <AlertDescription>{errorCopy[state.errorCode]}</AlertDescription>
                    </Alert>
                ) : null}
                <Field>
                    <Button className="min-h-11" disabled={pending} type="submit">
                        {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                        {pending ? "正在保存…" : "保存新密码"}
                    </Button>
                </Field>
            </FieldGroup>
        </form>
    );
}
