"use client";

import { useFormStatus } from "react-dom";
import { LogOut } from "lucide-react";

import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { DropdownMenuItem } from "@zentrix/package-shadcn_ui/components/dropdown-menu";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { canLeavePortal } from "./before-portal-leave";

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
        <form action={action} onSubmit={(event) => {
            if (!canLeavePortal(document, "sign-out")) event.preventDefault();
        }}>
            <DropdownMenuItem
                className="w-full justify-start px-2.5 py-1 focus:bg-destructive/20 focus:text-destructive"
                nativeButton
                variant="destructive"
                render={
                    <Button
                        className="w-full justify-start focus:bg-destructive/20 focus:text-destructive"
                        type="submit"
                        variant="destructive"
                    />
                }>
                <SignOutLabel />
            </DropdownMenuItem>
        </form>
    );
}
