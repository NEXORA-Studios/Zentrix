"use client";

import { LoaderCircle, Save } from "lucide-react";
import { useActionState } from "react";
import { saveEnvironmentAction, updateRuntimeSettingAction } from "@/app/actions/runtime";

type Copy = (typeof import("@/lib/messages").messages)["zh-CN"];

export function EnvironmentForm({ copy }: { copy: Copy }) {
    const [state, action, pending] = useActionState(saveEnvironmentAction, {} as { status?: "saved" | "error" });
    return (
        <form action={action} className="grid gap-3 border-y border-border py-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.runtime.environmentKey}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-mono text-sm font-normal"
                    maxLength={100}
                    name="environmentKey"
                    pattern="[a-z0-9._-]{2,100}"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.runtime.displayName}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 text-sm font-normal"
                    maxLength={160}
                    name="displayName"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.runtime.category}
                <select
                    className="min-h-11 rounded-md border border-input bg-background px-3 text-sm font-normal"
                    name="category">
                    <option value="python_basic">Python basic</option>
                    <option value="data_analysis">Data analysis</option>
                </select>
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.runtime.pythonVersion}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-mono text-sm font-normal"
                    maxLength={24}
                    name="pythonVersion"
                    placeholder="3.12.1"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
                {copy.runtime.imageDigest}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-mono text-xs font-normal"
                    maxLength={80}
                    name="imageDigest"
                    placeholder="sha256:..."
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
                {copy.runtime.dependencyLock}
                <textarea
                    className="min-h-32 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs font-normal"
                    maxLength={500000}
                    name="dependencyLock"
                    required
                />
            </label>
            {state.status === "error" ? (
                <p className="text-sm text-destructive sm:col-span-2" role="alert">
                    {copy.common.failed}
                </p>
            ) : null}
            {state.status === "saved" ? (
                <p className="text-sm text-primary sm:col-span-2" role="status">
                    {copy.common.saved}
                </p>
            ) : null}
            <button
                className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60 sm:col-span-2"
                disabled={pending}
                type="submit">
                {pending ? (
                    <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                ) : (
                    <Save aria-hidden="true" className="size-4" />
                )}
                {pending ? copy.common.saving : copy.runtime.saveEnvironment}
            </button>
        </form>
    );
}

export function RuntimeSettingForm({ copy }: { copy: Copy }) {
    const [state, action, pending] = useActionState(updateRuntimeSettingAction, {} as { status?: "saved" | "error" });
    return (
        <form action={action} className="grid gap-3 border-y border-border py-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.runtime.setting}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-mono text-sm font-normal"
                    maxLength={100}
                    name="settingKey"
                    pattern="[a-z0-9._-]{2,100}"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.runtime.reason}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 text-sm font-normal"
                    maxLength={1000}
                    name="reason"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
                {copy.runtime.value}
                <textarea
                    className="min-h-28 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs font-normal"
                    maxLength={32768}
                    name="settingValue"
                    placeholder={'{"value": 1}'}
                    required
                />
            </label>
            {state.status === "error" ? (
                <p className="text-sm text-destructive sm:col-span-2" role="alert">
                    {copy.common.failed}
                </p>
            ) : null}
            {state.status === "saved" ? (
                <p className="text-sm text-primary sm:col-span-2" role="status">
                    {copy.common.saved}
                </p>
            ) : null}
            <button
                className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold hover:bg-muted disabled:opacity-60 sm:col-span-2"
                disabled={pending}
                type="submit">
                {pending ? (
                    <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                ) : (
                    <Save aria-hidden="true" className="size-4" />
                )}
                {pending ? copy.common.saving : copy.runtime.updateSetting}
            </button>
        </form>
    );
}
