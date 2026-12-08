"use client";

import { ArrowDownLeft } from "lucide-react";

import { Avatar, AvatarFallback } from "@zentrix/ui/components/avatar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@zentrix/ui/components/dropdown-menu";

import { SignOutMenuItem } from "./sign-out-menu-item";

export type PortalUser = { displayName: string; username: string; roleLabel: string };

export function PortalUserMenu({ user, signOutAction }: { user: PortalUser; signOutAction?: () => Promise<void> }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={`${user.displayName}，${user.roleLabel}，打开账户菜单`}
                className="group/user-menu flex min-h-12 w-full min-w-0 items-center gap-3 rounded-lg p-2 text-start transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-sidebar-accent">
                <Avatar size="lg">
                    <AvatarFallback>
                        {Array.from(user.displayName || user.username)
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()}
                    </AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-sm font-medium" title={user.displayName}>
                        {user.displayName}
                    </span>
                    <span className="truncate text-xs text-muted-foreground" title={`@${user.username} · ${user.roleLabel}`}>
                        @{user.username} · {user.roleLabel}
                    </span>
                </span>
                <ArrowDownLeft
                    aria-hidden="true"
                    className="shrink-0 text-muted-foreground transition-transform group-data-popup-open/user-menu:-rotate-90"
                />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64" side="top" sideOffset={8}>
                <DropdownMenuLabel className="flex flex-col gap-1 px-2 py-2">
                    <span className="truncate text-sm font-medium" title={user.displayName}>
                        {user.displayName}
                    </span>
                    <span className="truncate text-xs font-normal text-muted-foreground">@{user.username}</span>
                </DropdownMenuLabel>
                {signOutAction ? (
                    <>
                        <DropdownMenuSeparator />
                        <SignOutMenuItem action={signOutAction} />
                    </>
                ) : null}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
