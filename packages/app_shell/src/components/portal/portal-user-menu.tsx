"use client";

import Link from "next/link";
import { MoreVertical, UserRound } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@zentrix/package-shadcn_ui/components/avatar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@zentrix/package-shadcn_ui/components/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@zentrix/package-shadcn_ui/components/sidebar";

import { SignOutMenuItem } from "./sign-out-menu-item";

export type PortalUser = {
    displayName: string;
    username: string;
    roleLabel: string;
    avatarUrl?: string | null;
};

export function PortalUserMenu({
    user,
    accountHref,
    signOutAction,
}: {
    user: PortalUser;
    accountHref: string;
    signOutAction?: () => Promise<void>;
}) {
    const { isMobile } = useSidebar();
    const externalAccountHref = /^https?:\/\//.test(accountHref);

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger
                        aria-label={`${user.displayName}，${user.roleLabel}，打开账户菜单`}
                        render={
                            <SidebarMenuButton
                                className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
                                size="lg"
                            />
                        }>
                        <Avatar size="default">
                            {user.avatarUrl ? <AvatarImage alt="" src={user.avatarUrl} /> : null}
                            <AvatarFallback>
                                {Array.from(user.displayName || user.username)
                                    .slice(0, 2)
                                    .join("")
                                    .toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                        <span className="grid min-w-0 flex-1 text-start text-sm leading-tight">
                            <span className="truncate font-medium" title={user.displayName}>
                                {user.displayName}
                            </span>
                            <span
                                className="truncate text-xs text-muted-foreground"
                                title={`@${user.username} · ${user.roleLabel}`}>
                                @{user.username} · {user.roleLabel}
                            </span>
                        </span>
                        <MoreVertical aria-hidden="true" className="shrink-0" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        align="end"
                        className="w-64 rounded-lg"
                        side={isMobile ? "bottom" : "right"}
                        sideOffset={4}>
                        <DropdownMenuGroup>
                            <DropdownMenuLabel className="flex flex-col gap-1 px-2 py-2">
                                <span className="truncate text-sm font-medium" title={user.displayName}>
                                    {user.displayName}
                                </span>
                                <span className="truncate text-xs font-normal text-muted-foreground">
                                    @{user.username} · {user.roleLabel}
                                </span>
                            </DropdownMenuLabel>
                            <DropdownMenuItem
                                render={externalAccountHref ? <a href={accountHref} /> : <Link href={accountHref} />}>
                                <UserRound aria-hidden="true" data-icon="inline-start" />
                                个人中心
                            </DropdownMenuItem>
                        </DropdownMenuGroup>
                        {signOutAction ? (
                            <>
                                <DropdownMenuSeparator />
                                <SignOutMenuItem action={signOutAction} />
                            </>
                        ) : null}
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
