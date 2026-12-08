"use client";

import { useFormStatus } from "react-dom";
import { LogOut } from "lucide-react";

import { DropdownMenuItem } from "@zentrix/ui/components/dropdown-menu";
import { Spinner } from "@zentrix/ui/components/spinner";

function SignOutLabel() {
    const { pending } = useFormStatus();

    return (
        <>
            {pending ? (
                <Spinner aria-hidden="true" data-icon="inline-start" />
            ) : (
                <LogOut aria-hidden="true" data-icon="inline-start" />
            )}
            {pending ? "正在退出…" : "退出登录"}
        </>
    );
}

export function SignOutMenuItem({ action }: { action: () => Promise<void> }) {
    return (
        <form action={action}>
            <DropdownMenuItem className="min-h-11 text-destructive focus:text-destructive" render={<button type="submit" />}>
                <SignOutLabel />
            </DropdownMenuItem>
        </form>
    );
}
