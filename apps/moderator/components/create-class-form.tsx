"use client";

import { useActionState } from "react";
import { createClassAction } from "@/app/actions/administration";

type Copy = (typeof import("@/lib/messages").messages)["zh-CN"];

export function CreateClassForm({ timezones, copy }: { timezones: string[]; copy: Copy }) {
    const [state, action, pending] = useActionState(createClassAction, {} as { status?: "saved" | "error" });
    return (
        <form
            action={action}
            className="grid gap-3 border-y border-border py-4 sm:grid-cols-[minmax(12rem,1fr)_minmax(12rem,18rem)_auto] sm:items-end">
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.users.className}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                    maxLength={120}
                    name="name"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.users.timezone}
                <select
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                    defaultValue="Asia/Shanghai"
                    name="timezone">
                    {timezones.map((zone) => (
                        <option key={zone} value={zone}>
                            {zone}
                        </option>
                    ))}
                </select>
            </label>
            <button
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                disabled={pending}
                type="submit">
                {pending ? copy.common.saving : copy.users.addClass}
            </button>
            {state.status === "error" ? (
                <p className="text-sm text-destructive sm:col-span-3" role="alert">
                    {copy.common.failed}
                </p>
            ) : null}
            {state.status === "saved" ? (
                <p aria-live="polite" className="text-sm text-primary sm:col-span-3" role="status">
                    {copy.common.saved}
                </p>
            ) : null}
        </form>
    );
}
