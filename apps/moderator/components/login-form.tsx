"use client";

import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Input } from "@zentrix/ui/components/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@zentrix/ui/components/input-group";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { loginAction } from "@/app/actions/auth";

export function LoginForm() {
    const t = useTranslations();
    const [state, action, pending] = useActionState(loginAction, {} as { errorCode?: "invalid" | "unavailable" | "wrongRole" });
    const [visible, setVisible] = useState(false);
    return (
        <form action={action}>
            <FieldGroup className="gap-5">
                <Field>
                    <FieldLabel htmlFor="username">{t("login.username")}</FieldLabel>
                    <Input
                        autoCapitalize="none"
                        autoComplete="username"
                        className="min-h-11"
                        id="username"
                        maxLength={40}
                        name="username"
                        required
                        spellCheck={false}
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="password">{t("login.password")}</FieldLabel>
                    <InputGroup className="min-h-11">
                        <InputGroupInput
                            autoComplete="current-password"
                            id="password"
                            maxLength={256}
                            name="password"
                            required
                            type={visible ? "text" : "password"}
                        />
                        <InputGroupAddon align="inline-end">
                            <InputGroupButton
                                size="icon-sm"
                                className="min-h-10 min-w-10"
                                aria-label={visible ? t("login.hidePassword") : t("login.showPassword")}
                                onClick={() => setVisible((value) => !value)}
                                type="button">
                                {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                            </InputGroupButton>
                        </InputGroupAddon>
                    </InputGroup>
                </Field>
                {state.errorCode ? (
                    <Alert variant="destructive" role="alert">
                        <AlertDescription>{t(`login.errors.${state.errorCode}`)}</AlertDescription>
                    </Alert>
                ) : null}
                <Button className="min-h-11" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner data-icon="inline-start" aria-hidden="true" className="motion-reduce:animate-none" />
                    ) : (
                        <LogIn data-icon="inline-start" aria-hidden="true" />
                    )}
                    {pending ? t("login.pending") : t("login.submit")}
                </Button>
            </FieldGroup>
        </form>
    );
}
