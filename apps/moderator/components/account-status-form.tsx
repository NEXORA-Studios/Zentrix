"use client";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/ui/components/collapsible";
import { Field, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Textarea } from "@zentrix/ui/components/textarea";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { setAccountStatusAction } from "@/app/actions/administration";

export function AccountStatusForm({ userId, isActive }: { userId: string; isActive: boolean }) {
    const t = useTranslations();
    const [state, action, pending] = useActionState(setAccountStatusAction, {} as { status?: "saved" | "error" });
    const nextStatus = isActive ? "disabled" : "active";
    return (
        <Collapsible className="max-w-lg">
            <CollapsibleTrigger render={<Button variant={isActive ? "destructive" : "ghost"} className="min-h-10" />}>
                {isActive ? t("users.disable") : t("users.enable")}
            </CollapsibleTrigger>
            <CollapsibleContent keepMounted>
                <form action={action}>
                    <FieldGroup className="mt-3 flex flex-col gap-3 border-l-2 border-border pl-4">
                        <input name="userId" type="hidden" value={userId} />
                        <input name="status" type="hidden" value={nextStatus} />
                        <Field>
                            <FieldLabel htmlFor={`account-status-reason-${userId}`}>{t("users.reason")}</FieldLabel>
                            <Textarea
                                className="min-h-16"
                                id={`account-status-reason-${userId}`}
                                maxLength={1000}
                                name="reason"
                                required
                            />
                        </Field>
                        {state.status === "error" ? (
                            <Alert variant="destructive" role="alert">
                                <AlertDescription>{t("common.failed")}</AlertDescription>
                            </Alert>
                        ) : null}
                        <Button variant="outline" className="min-h-10 w-fit" disabled={pending} type="submit">
                            {pending ? t("common.saving") : isActive ? t("users.disable") : t("users.enable")}
                        </Button>
                    </FieldGroup>
                </form>
            </CollapsibleContent>
        </Collapsible>
    );
}
