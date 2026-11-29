"use client";

import { Field, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Input } from "@zentrix/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@zentrix/ui/components/native-select";
import { useActionState } from "react";
import { createClassAction } from "@/app/actions/administration";

type Copy = (typeof import("@/lib/messages").messages)["zh-CN"];

export function CreateClassForm({ timezones, copy }: { timezones: string[]; copy: Copy }) {
    const [state, action, pending] = useActionState(createClassAction, {} as { status?: "saved" | "error" });
    return (
        <form action={action}>
            <FieldGroup className="grid gap-3 border-y border-border py-4 sm:grid-cols-[minmax(12rem,1fr)_minmax(12rem,18rem)_auto] sm:items-end">
                <Field>
                    <FieldLabel htmlFor="class-name">{copy.users.className}</FieldLabel>
                    <Input className="min-h-11" id="class-name" maxLength={120} name="name" required />
                </Field>
                <Field>
                    <FieldLabel htmlFor="class-timezone">{copy.users.timezone}</FieldLabel>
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
                    {pending ? copy.common.saving : copy.users.addClass}
                </Button>
                {state.status === "error" ? (
                    <Alert variant="destructive" className="sm:col-span-3" role="alert">
                        <AlertDescription>{copy.common.failed}</AlertDescription>
                    </Alert>
                ) : null}
                {state.status === "saved" ? (
                    <Alert role="status" aria-live="polite" className="sm:col-span-3">
                        <AlertDescription>{copy.common.saved}</AlertDescription>
                    </Alert>
                ) : null}
            </FieldGroup>
        </form>
    );
}
