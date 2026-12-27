"use client";

import { useActionState, useId } from "react";

import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Field, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";

import { resendConfirmationAction } from "@/app/actions/auth";

export function ResendConfirmationForm() {
    const fieldId = useId();
    const [state, action, pending] = useActionState(resendConfirmationAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-email`}>注册邮箱</FieldLabel>
                    <Input
                        autoComplete="email"
                        className="min-h-11"
                        id={`${fieldId}-email`}
                        maxLength={254}
                        name="email"
                        placeholder="开放账户注册时填写的邮箱"
                        required
                        type="email"
                    />
                </Field>
                <Button className="min-h-11 w-full" disabled={pending} type="submit">
                    {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                    {pending ? "正在发送…" : "重新发送确认邮件"}
                </Button>
                {state.message ? (
                    <ToastAlert
                        role={state.status === "error" ? "alert" : "status"}
                        variant={state.status === "error" ? "destructive" : undefined}>
                        <AlertDescription>{state.message}</AlertDescription>
                    </ToastAlert>
                ) : null}
            </FieldGroup>
        </form>
    );
}
