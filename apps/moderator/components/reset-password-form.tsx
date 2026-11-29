"use client";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/ui/components/collapsible";
import { Field, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Textarea } from "@zentrix/ui/components/textarea";
import { useActionState } from "react";
import { resetPasswordAction } from "@/app/actions/administration";

type Copy = (typeof import("@/lib/messages").messages)["zh-CN"];

export function ResetPasswordForm({ userId, copy }: { userId: string; copy: Copy }) {
    const [state, action, pending] = useActionState(
        resetPasswordAction,
        {} as { temporaryPassword?: string; status?: "saved" | "error" }
    );
    return (
        <Collapsible className="max-w-lg">
            <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
                {copy.users.passwordReset}
            </CollapsibleTrigger>
            <CollapsibleContent keepMounted>
                <form action={action}>
                    <FieldGroup className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
                        <input name="userId" type="hidden" value={userId} />
                        <Field>
                            <FieldLabel htmlFor={`reset-password-reason-${userId}`}>{copy.users.reason}</FieldLabel>
                            <Textarea
                                className="min-h-16"
                                id={`reset-password-reason-${userId}`}
                                maxLength={1000}
                                name="reason"
                                required
                            />
                        </Field>
                        {state.status === "error" ? (
                            <Alert variant="destructive" role="alert">
                                <AlertDescription>{copy.common.failed}</AlertDescription>
                            </Alert>
                        ) : null}
                        <Button variant="outline" className="min-h-10 w-fit" disabled={pending} type="submit">
                            {pending ? copy.common.saving : copy.users.passwordReset}
                        </Button>
                        {state.temporaryPassword ? (
                            <Alert role="status" aria-live="polite" className="break-all">
                                <AlertDescription>
                                    <strong>{copy.users.temporaryPassword}:</strong>{" "}
                                    <code className="font-mono">{state.temporaryPassword}</code>
                                </AlertDescription>
                            </Alert>
                        ) : null}
                    </FieldGroup>
                </form>
            </CollapsibleContent>
        </Collapsible>
    );
}
