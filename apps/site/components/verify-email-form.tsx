"use client";

import { useActionState, useId } from "react";

import { AlertDescription } from "@zentrix/package-ui/components/alert";
import { Button } from "@zentrix/package-ui/components/button";
import { Field, FieldGroup, FieldLabel } from "@zentrix/package-ui/components/field";
import { Input } from "@zentrix/package-ui/components/input";
import { Spinner } from "@zentrix/package-ui/components/spinner";
import { ToastAlert } from "@zentrix/package-ui/components/toast-alert";

import { verifyEmailAction } from "@/app/actions/auth";

export function VerifyEmailForm({ email }: { email: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(verifyEmailAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-email`}>注册邮箱</FieldLabel>
                    <Input
                        autoComplete="email"
                        className="min-h-11"
                        defaultValue={email}
                        id={`${fieldId}-email`}
                        maxLength={254}
                        name="email"
                        required
                        type="email"
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-token`}>邮箱验证码</FieldLabel>
                    <Input
                        autoComplete="one-time-code"
                        className="min-h-11 text-center font-mono text-lg tracking-[0.35em]"
                        id={`${fieldId}-token`}
                        inputMode="numeric"
                        maxLength={6}
                        name="token"
                        pattern="[0-9]{6}"
                        placeholder="输入 6 位验证码"
                        required
                    />
                </Field>
                <p className="text-sm leading-6 text-muted-foreground">
                    验证码已发送到你的邮箱，请在有效期内输入完成验证。
                </p>
                {state.message ? (
                    <ToastAlert
                        role={state.status === "error" ? "alert" : "status"}
                        variant={state.status === "error" ? "destructive" : undefined}>
                        <AlertDescription>{state.message}</AlertDescription>
                    </ToastAlert>
                ) : null}
                <Button className="min-h-11 w-full" disabled={pending} type="submit">
                    {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                    {pending ? "正在验证…" : "验证邮箱"}
                </Button>
            </FieldGroup>
        </form>
    );
}
