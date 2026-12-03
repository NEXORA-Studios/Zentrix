"use client";

import { Field, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Input } from "@zentrix/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@zentrix/ui/components/native-select";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { createClassAction } from "@/app/actions/administration";

export function CreateClassForm({ timezones }: { timezones: string[] }) {
    const t = useTranslations();
    const [state, action, pending] = useActionState(createClassAction, {} as { status?: "saved" | "error" });
    return (
        <form action={action}>
            <FieldGroup className="grid gap-3 border-y border-border py-4 sm:grid-cols-[minmax(12rem,1fr)_minmax(12rem,18rem)_auto] sm:items-end">
                <Field>
                    <FieldLabel htmlFor="class-name">{t("users.className")}</FieldLabel>
                    <Input className="min-h-11" id="class-name" maxLength={120} name="name" required />
                </Field>
                <Field>
                    <FieldLabel htmlFor="class-timezone">{t("users.timezone")}</FieldLabel>
                    <NativeSelect
                        className="w-full [&>select]:min-h-11"
                        defaultValue="Asia/Shanghai"
                        id="class-timezone"
                        name="timezone">
                        {timezones.map((zone) => (
                            <NativeSelectOption key={zone} value={zone}>
                                {zone}
                            </NativeSelectOption>
                        ))}
                    </NativeSelect>
                </Field>
                <Button className="min-h-11" disabled={pending} type="submit">
                    {pending ? t("common.saving") : t("users.addClass")}
                </Button>
                {state.status === "error" ? (
                    <Alert variant="destructive" className="sm:col-span-3" role="alert">
                        <AlertDescription>{t("common.failed")}</AlertDescription>
                    </Alert>
                ) : null}
                {state.status === "saved" ? (
                    <Alert role="status" aria-live="polite" className="sm:col-span-3">
                        <AlertDescription>{t("common.saved")}</AlertDescription>
                    </Alert>
                ) : null}
            </FieldGroup>
        </form>
    );
}
