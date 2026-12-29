"use client";

import { useState, type FormEvent } from "react";
import { Info } from "lucide-react";

import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription, AlertTitle } from "@zentrix/package-shadcn_ui/components/alert";
import { AuthPasswordInput } from "./auth-password-input";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";

type AuthRegisterFormProps = {
    loginHref: string;
    notice?: string;
    action?: (data: FormData) => Promise<{ message?: string; status?: "ok" | "error" }>;
    showEmail?: boolean;
    showDisplayName?: boolean;
    showRegistrationKey?: boolean;
    defaultRegistrationKey?: string;
    hiddenFields?: { name: string; value: string }[];
};

export function AuthRegisterForm({
    loginHref,
    notice,
    action,
    showEmail = false,
    showDisplayName = false,
    showRegistrationKey = false,
    defaultRegistrationKey,
    hiddenFields,
}: AuthRegisterFormProps) {
    const [mismatch, setMismatch] = useState(false);
    const [message, setMessage] = useState<string>();
    const [resultStatus, setResultStatus] = useState<"ok" | "error" | undefined>();
    const [pending, setPending] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (data.get("password") !== data.get("confirmation")) {
            setMismatch(true);
            event.currentTarget.querySelector<HTMLInputElement>("#confirmation")?.focus();
            return;
        }
        setMismatch(false);
        if (!action) {
            // UI-only: never send or persist credentials without an injected action.
            setResultStatus("error");
            setMessage("你的信息未提交，也未创建账号。请联系管理员开通。");
            return;
        }
        setPending(true);
        try {
            const result = await action(data);
            setResultStatus(result.status === "error" ? "error" : "ok");
            setMessage(result.message ?? "注册暂时无法完成，请稍后重试。");
        } catch {
            setResultStatus("error");
            setMessage("注册暂时无法完成，请稍后重试。");
        } finally {
            setPending(false);
        }
    }

    return (
        <form aria-busy={pending} aria-labelledby="auth-title" onSubmit={handleSubmit}>
            <FieldGroup>
                {hiddenFields?.map((field) => (
                    <input key={field.name} name={field.name} type="hidden" value={field.value} />
                ))}
                {showDisplayName ? (
                    <Field>
                        <FieldLabel htmlFor="displayName">姓名</FieldLabel>
                        <Input
                            autoComplete="name"
                            className="min-h-11"
                            id="displayName"
                            maxLength={80}
                            name="displayName"
                            placeholder="用于课堂与批改显示的名字"
                            required
                        />
                    </Field>
                ) : null}
                <Field>
                    <FieldLabel htmlFor="username">用户名</FieldLabel>
                    <Input
                        aria-describedby="username-hint"
                        autoCapitalize="none"
                        autoComplete="username"
                        className="min-h-11"
                        id="username"
                        maxLength={40}
                        minLength={3}
                        name="username"
                        pattern="[a-zA-Z0-9._\-]{3,40}"
                        placeholder="设置你的用户名"
                        required
                        spellCheck={false}
                    />
                    <FieldDescription id="username-hint">3–40 位英文字母、数字、点、下划线或短横线。</FieldDescription>
                </Field>
                {showEmail ? (
                    <Field>
                        <FieldLabel htmlFor="email">邮箱</FieldLabel>
                        <Input
                            autoComplete="email"
                            className="min-h-11"
                            id="email"
                            maxLength={254}
                            name="email"
                            placeholder="用于验证与找回账号"
                            required
                            type="email"
                        />
                    </Field>
                ) : null}
                {showRegistrationKey ? (
                    <Field>
                        <FieldLabel htmlFor="registrationKey">注册 Key</FieldLabel>
                        <Input
                            autoCapitalize="characters"
                            className="min-h-11 font-mono"
                            defaultValue={defaultRegistrationKey}
                            id="registrationKey"
                            maxLength={16}
                            name="registrationKey"
                            pattern="[A-Za-z0-9]{6,16}"
                            placeholder="老师发给你的 8 位注册 Key"
                            required
                            spellCheck={false}
                        />
                        <FieldDescription id="registration-key-hint">
                            用老师发给你的注册 Key 创建账号。注册成功后，在「管理角色 / 激活角色」确认入班并激活学员角色。
                        </FieldDescription>
                    </Field>
                ) : null}
                <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor="password">密码</FieldLabel>
                        <AuthPasswordInput
                            aria-describedby="password-hint"
                            autoComplete="new-password"
                            id="password"
                            maxLength={256}
                            minLength={8}
                            name="password"
                            onChange={() => {
                                setMismatch(false);
                                setMessage(undefined);
                            }}
                            placeholder="设置密码"
                            required
                        />
                    </Field>
                    <Field data-invalid={mismatch || undefined}>
                        <FieldLabel htmlFor="confirmation">确认密码</FieldLabel>
                        <AuthPasswordInput
                            aria-describedby={mismatch ? "confirmation-error" : "password-hint"}
                            aria-invalid={mismatch || undefined}
                            autoComplete="new-password"
                            id="confirmation"
                            maxLength={256}
                            minLength={8}
                            name="confirmation"
                            onChange={() => {
                                setMismatch(false);
                                setMessage(undefined);
                            }}
                            placeholder="再次输入"
                            required
                        />
                        {mismatch ? <FieldError id="confirmation-error">两次输入的密码不一致。</FieldError> : null}
                    </Field>
                </FieldGroup>
                <FieldDescription id="password-hint">密码长度为 8–256 位。</FieldDescription>
                {message || notice ? (
                    <ToastAlert
                        role={resultStatus === "error" ? "alert" : "status"}
                        variant={resultStatus === "error" ? "destructive" : undefined}>
                        <Info aria-hidden="true" />
                        <AlertTitle>{message ? "注册提示" : action ? "账号注册" : "暂未开放自主注册"}</AlertTitle>
                        <AlertDescription>{message ?? notice}</AlertDescription>
                    </ToastAlert>
                ) : null}
                <Field>
                    <Button className="min-h-11" disabled={pending} type="submit">
                        {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                        {pending ? "正在注册…" : "注册账号"}
                    </Button>
                </Field>
                <FieldDescription className="text-center">
                    已有账号？ <a href={loginHref}>返回登录</a>
                </FieldDescription>
            </FieldGroup>
        </form>
    );
}
