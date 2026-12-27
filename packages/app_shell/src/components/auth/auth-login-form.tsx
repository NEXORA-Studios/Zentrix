"use client";

import { useActionState, useState } from "react";

import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { AuthPasswordInput } from "./auth-password-input";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";

export type AuthLoginState = { errorCode?: "invalid" | "unavailable" | "wrongRole"; message?: string };

type AuthLoginFormProps = {
    action: (state: AuthLoginState, formData: FormData) => Promise<AuthLoginState>;
    errors: Record<NonNullable<AuthLoginState["errorCode"]>, string>;
    registerHref: string;
    initialStatus?: string;
    hiddenFields?: { name: string; value: string }[];
    mode?: "unified" | "open";
};

export function AuthLoginForm({
    action,
    errors,
    registerHref,
    initialStatus,
    hiddenFields,
    mode = "unified",
}: AuthLoginFormProps) {
    const [state, formAction, pending] = useActionState(action, {});
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const initialError =
        initialStatus === "unavailable" ? "unavailable" : initialStatus === "wrong-role" ? "wrongRole" : undefined;
    const verified = initialStatus === "verified";
    const errorCode = state.errorCode ?? initialError;
    const errorMessage = state.message ?? (errorCode ? errors[errorCode] : undefined);

    return (
        <form action={formAction} aria-busy={pending} aria-labelledby="auth-title">
            <FieldGroup>
                {hiddenFields?.map((field) => (
                    <input key={field.name} name={field.name} type="hidden" value={field.value} />
                ))}
                <Field data-invalid={errorCode === "invalid" || undefined}>
                    <FieldLabel htmlFor="username">{mode === "open" ? "邮箱" : "用户名"}</FieldLabel>
                    <Input
                        aria-invalid={errorCode === "invalid" || undefined}
                        autoCapitalize="none"
                        autoComplete={mode === "open" ? "email" : "username"}
                        className="min-h-11"
                        id="username"
                        maxLength={mode === "open" ? 254 : 40}
                        minLength={mode === "open" ? undefined : 3}
                        name="username"
                        onChange={(event) => setUsername(event.target.value)}
                        pattern={mode === "open" ? undefined : "[a-zA-Z0-9._\\-]{3,40}"}
                        placeholder={mode === "open" ? "请输入注册邮箱" : "请输入用户名"}
                        required
                        spellCheck={false}
                        type={mode === "open" ? "email" : "text"}
                        value={username}
                    />
                </Field>
                <Field data-invalid={errorCode === "invalid" || undefined}>
                    <FieldLabel htmlFor="password">密码</FieldLabel>
                    <AuthPasswordInput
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
                {errorMessage ? (
                    <ToastAlert id="login-error" role="alert" variant="destructive">
                        <AlertDescription>{errorMessage}</AlertDescription>
                    </ToastAlert>
                ) : verified ? (
                    <ToastAlert role="status">
                        <AlertDescription>邮箱验证成功，请使用注册邮箱和密码登录。</AlertDescription>
                    </ToastAlert>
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
