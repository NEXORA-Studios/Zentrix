"use client";

import { Field, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Button } from "@zentrix/ui/components/button";
import { Input } from "@zentrix/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@zentrix/ui/components/native-select";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Textarea } from "@zentrix/ui/components/textarea";
import { Save } from "lucide-react";
import { useActionState } from "react";
import { saveEnvironmentAction, updateRuntimeSettingAction } from "@/app/actions/runtime";

type Copy = (typeof import("@/lib/messages").messages)["zh-CN"];

export function EnvironmentForm({ copy }: { copy: Copy }) {
    const [state, action, pending] = useActionState(saveEnvironmentAction, {} as { status?: "saved" | "error" });
    return (
        <form action={action}>
            <FieldGroup className="grid gap-3 border-y border-border py-4 sm:grid-cols-2">
                <Field>
                    <FieldLabel htmlFor="environment-key">{copy.runtime.environmentKey}</FieldLabel>
                    <Input
                        className="min-h-11 font-mono"
                        id="environment-key"
                        maxLength={100}
                        name="environmentKey"
                        pattern="[a-z0-9._\-]{2,100}"
                        required
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="environment-display-name">{copy.runtime.displayName}</FieldLabel>
                    <Input className="min-h-11" id="environment-display-name" maxLength={160} name="displayName" required />
                </Field>
                <Field>
                    <FieldLabel htmlFor="environment-category">{copy.runtime.category}</FieldLabel>
                    <NativeSelect className="w-full [&>select]:min-h-11" id="environment-category" name="category">
                        <NativeSelectOption value="python_basic">Python basic</NativeSelectOption>
                        <NativeSelectOption value="data_analysis">Data analysis</NativeSelectOption>
                    </NativeSelect>
                </Field>
                <Field>
                    <FieldLabel htmlFor="environment-python-version">{copy.runtime.pythonVersion}</FieldLabel>
                    <Input
                        className="min-h-11 font-mono"
                        id="environment-python-version"
                        maxLength={24}
                        name="pythonVersion"
                        placeholder="3.12.1"
                        required
                    />
                </Field>
                <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="environment-image-digest">{copy.runtime.imageDigest}</FieldLabel>
                    <Input
                        className="min-h-11 font-mono"
                        id="environment-image-digest"
                        maxLength={80}
                        name="imageDigest"
                        placeholder="sha256:..."
                        required
                    />
                </Field>
                <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="environment-dependency-lock">{copy.runtime.dependencyLock}</FieldLabel>
                    <Textarea
                        className="min-h-32 font-mono"
                        id="environment-dependency-lock"
                        maxLength={500000}
                        name="dependencyLock"
                        required
                    />
                </Field>
                {state.status === "error" ? (
                    <Alert variant="destructive" className="sm:col-span-2" role="alert">
                        <AlertDescription>{copy.common.failed}</AlertDescription>
                    </Alert>
                ) : null}
                {state.status === "saved" ? (
                    <Alert role="status" aria-live="polite" className="sm:col-span-2">
                        <AlertDescription>{copy.common.saved}</AlertDescription>
                    </Alert>
                ) : null}
                <Button className="min-h-11 w-fit sm:col-span-2" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? copy.common.saving : copy.runtime.saveEnvironment}
                </Button>
            </FieldGroup>
        </form>
    );
}

export function RuntimeSettingForm({ copy }: { copy: Copy }) {
    const [state, action, pending] = useActionState(updateRuntimeSettingAction, {} as { status?: "saved" | "error" });
    return (
        <form action={action}>
            <FieldGroup className="grid gap-3 border-y border-border py-4 sm:grid-cols-2">
                <Field>
                    <FieldLabel htmlFor="runtime-setting-key">{copy.runtime.setting}</FieldLabel>
                    <Input
                        className="min-h-11 font-mono"
                        id="runtime-setting-key"
                        maxLength={100}
                        name="settingKey"
                        pattern="[a-z0-9._\-]{2,100}"
                        required
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="runtime-setting-reason">{copy.runtime.reason}</FieldLabel>
                    <Input className="min-h-11" id="runtime-setting-reason" maxLength={1000} name="reason" required />
                </Field>
                <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="runtime-setting-value">{copy.runtime.value}</FieldLabel>
                    <Textarea
                        className="min-h-28 font-mono"
                        id="runtime-setting-value"
                        maxLength={32768}
                        name="settingValue"
                        placeholder={'{"value": 1}'}
                        required
                    />
                </Field>
                {state.status === "error" ? (
                    <Alert variant="destructive" className="sm:col-span-2" role="alert">
                        <AlertDescription>{copy.common.failed}</AlertDescription>
                    </Alert>
                ) : null}
                {state.status === "saved" ? (
                    <Alert role="status" aria-live="polite" className="sm:col-span-2">
                        <AlertDescription>{copy.common.saved}</AlertDescription>
                    </Alert>
                ) : null}
                <Button variant="outline" className="min-h-11 w-fit sm:col-span-2" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? copy.common.saving : copy.runtime.updateSetting}
                </Button>
            </FieldGroup>
        </form>
    );
}
