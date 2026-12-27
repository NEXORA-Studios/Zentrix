"use client";

import { useActionState } from "react";
import { LogOut } from "lucide-react";

import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";

export function SignOutForm({ action }: { action: () => Promise<void> }) {
    const [, formAction, pending] = useActionState(async () => {
        await action();
        return null;
    }, null);

    return (
        <form action={formAction} aria-label="退出登录" aria-busy={pending}>
            <Button className="min-h-11" disabled={pending} type="submit" variant="destructive">
                {pending ? (
                    <Spinner aria-hidden="true" data-icon="inline-start" />
                ) : (
                    <LogOut aria-hidden="true" data-icon="inline-start" />
                )}
                {pending ? "正在退出…" : "退出登录"}
            </Button>
        </form>
    );
}
