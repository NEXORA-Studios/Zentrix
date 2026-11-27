"use client";

import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Input } from "@zentrix/ui/components/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@zentrix/ui/components/input-group";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { useActionState, useState } from "react";
import { loginAction, type LoginState } from "@/app/actions/auth";

type Copy = {
    login: {
        username: string;
        password: string;
        submit: string;
        pending: string;
        showPassword: string;
        hidePassword: string;
        errors: Record<NonNullable<LoginState["errorCode"]>, string>;
    };
};

export function LoginForm({ copy }: { copy: Copy }) {
    const [state, action, pending] = useActionState(loginAction, {} as { errorCode?: "invalid" | "unavailable" | "wrongRole" });
    const [visible, setVisible] = useState(false);
    return (
        <form action={action}>
            <FieldGroup className="gap-5">
                <Field>
                    <FieldLabel htmlFor="username">{copy.login.username}</FieldLabel>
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
                    <FieldLabel htmlFor="password">{copy.login.password}</FieldLabel>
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
                                aria-label={visible ? copy.login.hidePassword : copy.login.showPassword}
                                onClick={() => setVisible((value) => !value)}
                                type="button">
                                {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                            </InputGroupButton>
                        </InputGroupAddon>
                    </InputGroup>
                </Field>
                {state.errorCode ? (
                    <Alert variant="destructive" role="alert">
                        <AlertDescription>{copy.login.errors[state.errorCode]}</AlertDescription>
                    </Alert>
                ) : null}
                <Button className="min-h-11" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner data-icon="inline-start" aria-hidden="true" className="motion-reduce:animate-none" />
                    ) : (
                        <LogIn data-icon="inline-start" aria-hidden="true" />
                    )}
                    {pending ? copy.login.pending : copy.login.submit}
                </Button>
            </FieldGroup>
        </form>
    );
}
