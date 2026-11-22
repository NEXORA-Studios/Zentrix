"use client";

import { FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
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
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.runtime.environmentKey}
                    <Input
                        className="min-h-11 font-mono"
                        maxLength={100}
                        name="environmentKey"
                        pattern="[a-z0-9._\-]{2,100}"
                        required
                    />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.runtime.displayName}
                    <Input className="min-h-11" maxLength={160} name="displayName" required />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.runtime.category}
                    <NativeSelect className="w-full [&>select]:min-h-11" name="category">
                        <NativeSelectOption value="python_basic">Python basic</NativeSelectOption>
                        <NativeSelectOption value="data_analysis">Data analysis</NativeSelectOption>
                    </NativeSelect>
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.runtime.pythonVersion}
                    <Input className="min-h-11 font-mono" maxLength={24} name="pythonVersion" placeholder="3.12.1" required />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium sm:col-span-2">
                    {copy.runtime.imageDigest}
                    <Input className="min-h-11 font-mono" maxLength={80} name="imageDigest" placeholder="sha256:..." required />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium sm:col-span-2">
                    {copy.runtime.dependencyLock}
                    <Textarea className="min-h-32 font-mono" maxLength={500000} name="dependencyLock" required />
                </FieldLabel>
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
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.runtime.setting}
                    <Input
                        className="min-h-11 font-mono"
                        maxLength={100}
                        name="settingKey"
                        pattern="[a-z0-9._\-]{2,100}"
                        required
                    />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.runtime.reason}
                    <Input className="min-h-11" maxLength={1000} name="reason" required />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium sm:col-span-2">
                    {copy.runtime.value}
                    <Textarea
                        className="min-h-28 font-mono"
                        maxLength={32768}
                        name="settingValue"
                        placeholder={'{"value": 1}'}
                        required
                    />
                </FieldLabel>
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
