"use client";

import { Eye, EyeOff, LoaderCircle, LogIn } from "lucide-react";
import { useActionState, useState } from "react";
import { loginAction, type LoginState } from "@/app/actions/auth";

type LoginCopy = {
    username: string;
    password: string;
    submit: string;
    pending: string;
    showPassword: string;
    hidePassword: string;
    errors: Record<NonNullable<LoginState["errorCode"]>, string>;
};

export function LoginForm({ copy }: { copy: LoginCopy }) {
    const [state, action, pending] = useActionState(loginAction, {});
    const [passwordVisible, setPasswordVisible] = useState(false);

    return (
        <form action={action} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
                <label className="text-sm font-medium" htmlFor="username">
                    {copy.username}
                </label>
                <input
                    autoCapitalize="none"
                    autoComplete="username"
                    className="min-h-11 rounded-md border border-input bg-background px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    id="username"
                    maxLength={40}
                    name="username"
                    required
                    spellCheck={false}
                />
            </div>
            <div className="flex flex-col gap-2">
                <label className="text-sm font-medium" htmlFor="password">
                    {copy.password}
                </label>
                <div className="flex min-h-11 items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
                    <input
                        autoComplete="current-password"
                        className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base outline-none"
                        id="password"
                        maxLength={256}
                        name="password"
                        required
                        type={passwordVisible ? "text" : "password"}
                    />
                    <button
                        aria-label={passwordVisible ? copy.hidePassword : copy.showPassword}
                        className="mr-1 grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        onClick={() => setPasswordVisible((visible) => !visible)}
                        type="button">
                        {passwordVisible ? (
                            <EyeOff aria-hidden="true" className="size-4" />
                        ) : (
                            <Eye aria-hidden="true" className="size-4" />
                        )}
                    </button>
                </div>
            </div>
            {state.errorCode ? (
                <p className="text-sm font-medium text-destructive" role="alert">
                    {copy.errors[state.errorCode]}
                </p>
            ) : null}
            <button
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-70"
                disabled={pending}
                type="submit">
                {pending ? (
                    <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                ) : (
                    <LogIn aria-hidden="true" className="size-4" />
                )}
                {pending ? copy.pending : copy.submit}
            </button>
        </form>
    );
}
