"use client";

import { useActionState } from "react";

import { AuthPasswordInput } from "./auth-password-input";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";

export type ChangePasswordFormState = {
    errorCode?: "current" | "mismatch" | "invalid" | "failed";
    message?: string;
};

const errorCopy: Record<NonNullable<ChangePasswordFormState["errorCode"]>, string> = {
    current: "当前密码不正确。",
    mismatch: "两次输入的密码不一致。",
    invalid: "密码长度需为 8–256 位。",
    failed: "密码更新失败，请稍后重试。",
};

export function ChangePasswordForm({
    action: changePasswordAction,
    hiddenFields,
}: {
    action: (previous: ChangePasswordFormState, data: FormData) => Promise<ChangePasswordFormState>;
    hiddenFields?: { name: string; value: string }[];
}) {
    const [state, action, pending] = useActionState(changePasswordAction, {});
    const errorMessage = state.message ?? (state.errorCode ? errorCopy[state.errorCode] : null);

    return (
        <form action={action} aria-busy={pending}>
            <FieldGroup>
                {hiddenFields?.map((field) => (
                    <input key={field.name} name={field.name} type="hidden" value={field.value} />
                ))}
                <Field data-invalid={state.errorCode === "current" || undefined}>
                    <FieldLabel htmlFor="current-password">当前密码</FieldLabel>
                    <AuthPasswordInput
                        aria-describedby="current-password-hint"
                        aria-invalid={state.errorCode === "current" || undefined}
                        autoComplete="current-password"
                        id="current-password"
                        maxLength={256}
                        minLength={1}
                        name="currentPassword"
                        required
                    />
                    <FieldDescription id="current-password-hint">首次登录时填写管理员提供的临时密码。</FieldDescription>
                </Field>
                <Field data-invalid={state.errorCode === "invalid" || undefined}>
                    <FieldLabel htmlFor="new-password">新密码</FieldLabel>
                    <AuthPasswordInput
                        aria-describedby="password-hint"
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
                        aria-describedby="password-hint"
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
                {errorMessage ? (
                    <ToastAlert id="password-error" role="alert" variant="destructive">
                        <AlertDescription>{errorMessage}</AlertDescription>
                    </ToastAlert>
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
