"use client";

import { useActionState, useId, useState } from "react";

import CodeSlots from "@zentrix/package-react_bits/components/CodeSlots";

import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Field, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";

import { verifyEmailAction } from "@/app/actions/auth";

export function VerifyEmailForm({ email }: { email: string }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(verifyEmailAction, {});
    const [token, setToken] = useState("");
    const [editedState, setEditedState] = useState<typeof state>();
    const hasError = state.status === "error" && state !== editedState;

    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <Field>
                    <div className="text-center">
                        <FieldLabel
                            id={`${fieldId}-email-label`}
                            className="mx-auto justify-center text-center text-xs text-muted-foreground">
                            邮箱
                        </FieldLabel>
                        <input type="hidden" name="email" value={email} />
                        <div aria-labelledby={`${fieldId}-email-label`} className="text-sm text-muted-foreground">
                            {email}
                        </div>
                    </div>
                </Field>
                <Field>
                    <CodeSlots
                        id={`${fieldId}-token`}
                        name="token"
                        ariaLabel="8 位邮箱验证码"
                        length={8}
                        required
                        disabled={pending}
                        value={token}
                        onChange={(code) => {
                            setToken(code);
                            if (code) setEditedState(state);
                        }}
                        status={hasError ? "error" : "idle"}
                        className="max-w-full! focus-within:ring-2 focus-within:ring-ring"
                        accentColor="var(--primary)"
                        inkColor="var(--foreground)"
                        digitColor="var(--foreground)"
                        slotColor="var(--background)"
                        dangerColor="var(--destructive)"
                        radius={8}
                    />
                </Field>
                <p className="text-sm leading-6 text-muted-foreground">验证码已发送到你的邮箱，请在有效期内输入完成验证。</p>
                {state.message && state !== editedState ? (
                    <ToastAlert
                        role={state.status === "error" ? "alert" : "status"}
                        variant={state.status === "error" ? "destructive" : undefined}>
                        <AlertDescription>{state.message}</AlertDescription>
                    </ToastAlert>
                ) : null}
                <Button className="min-h-11 w-full" disabled={pending || token.length !== 8} type="submit">
                    {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                    {pending ? "正在验证…" : "验证邮箱"}
                </Button>
            </FieldGroup>
        </form>
    );
}
