"use client";

import { useRef, useState, type FormEvent } from "react";
import { Info } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@zentrix/ui/components/alert";
import { AuthPasswordInput } from "./auth-password-input";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Button } from "@zentrix/ui/components/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Input } from "@zentrix/ui/components/input";

type AuthRegisterFormProps = {
    loginHref: string;
    notice: string;
    action?: (data: FormData) => Promise<{ message: string }>;
};

export function AuthRegisterForm({ loginHref, notice, action }: AuthRegisterFormProps) {
    const [mismatch, setMismatch] = useState(false);
    const [message, setMessage] = useState<string>();
    const [pending, setPending] = useState(false);
    const noticeRef = useRef<HTMLDivElement>(null);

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
            setMessage("你的信息未提交，也未创建账号。请联系管理员开通。");
            noticeRef.current?.focus();
            return;
        }
        setPending(true);
        try {
            const result = await action(data);
            setMessage(result.message);
        } catch {
            setMessage("注册暂时无法完成，请稍后重试。");
        } finally {
            setPending(false);
            noticeRef.current?.focus();
        }
    }

    return (
        <form aria-busy={pending} aria-labelledby="auth-title" onSubmit={handleSubmit}>
            <FieldGroup>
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
                <Alert ref={noticeRef} tabIndex={-1} role="status">
                    <Info aria-hidden="true" />
                    <AlertTitle>{message ? "注册提示" : action ? "账号注册" : "暂未开放自主注册"}</AlertTitle>
                    <AlertDescription>{message ?? notice}</AlertDescription>
                </Alert>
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
