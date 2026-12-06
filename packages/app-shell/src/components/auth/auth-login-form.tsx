"use client";

import { useActionState, useState } from "react";

import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { AuthPasswordInput } from "./auth-password-input";
import { Button } from "@zentrix/ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Input } from "@zentrix/ui/components/input";
import { Spinner } from "@zentrix/ui/components/spinner";

export type AuthLoginState = { errorCode?: "invalid" | "unavailable" | "wrongRole" };

type AuthLoginFormProps = {
    action: (state: AuthLoginState, formData: FormData) => Promise<AuthLoginState>;
    errors: Record<NonNullable<AuthLoginState["errorCode"]>, string>;
    registerHref: string;
    initialStatus?: string;
};

export function AuthLoginForm({ action, errors, registerHref, initialStatus }: AuthLoginFormProps) {
    const [state, formAction, pending] = useActionState(action, {});
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const initialError =
        initialStatus === "unavailable" ? "unavailable" : initialStatus === "wrong-role" ? "wrongRole" : undefined;
    const errorCode = state.errorCode ?? initialError;

    return (
        <form action={formAction} aria-busy={pending} aria-labelledby="auth-title">
            <FieldGroup>
                <Field data-invalid={errorCode === "invalid" || undefined}>
                    <FieldLabel htmlFor="username">用户名</FieldLabel>
                    <Input
                        aria-describedby={errorCode ? "login-error" : undefined}
                        aria-invalid={errorCode === "invalid" || undefined}
                        autoCapitalize="none"
                        autoComplete="username"
                        className="min-h-11"
                        id="username"
                        maxLength={40}
                        minLength={3}
                        name="username"
                        onChange={(event) => setUsername(event.target.value)}
                        pattern="[a-zA-Z0-9._\-]{3,40}"
                        placeholder="请输入用户名"
                        required
                        spellCheck={false}
                        value={username}
                    />
                </Field>
                <Field data-invalid={errorCode === "invalid" || undefined}>
                    <FieldLabel htmlFor="password">密码</FieldLabel>
                    <AuthPasswordInput
                        aria-describedby={errorCode ? "login-error" : undefined}
                        aria-invalid={errorCode === "invalid" || undefined}
                        autoComplete="current-password"
                        id="password"
                        maxLength={256}
                        name="password"
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="请输入密码"
                        required
                        value={password}
                    />
                </Field>
                {errorCode ? (
                    <Alert id="login-error" role="alert" variant="destructive">
                        <AlertDescription>{errors[errorCode]}</AlertDescription>
                    </Alert>
                ) : null}
                <Field>
                    <Button className="min-h-11" disabled={pending} type="submit">
                        {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                        {pending ? "正在登录…" : "登录"}
                    </Button>
                </Field>
                <FieldDescription className="text-center">
                    还没有账号？ <a href={registerHref}>注册账号</a>
                </FieldDescription>
            </FieldGroup>
        </form>
    );
}
