"use client";

import { Building2, Check, ChevronsUpDown, Layers, UserRound } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@zentrix/package-shadcn_ui/components/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@zentrix/package-shadcn_ui/components/sidebar";

export type WorkspacePicker = {
    current: string | undefined;
    options: { id: string; name: string; subtitle: string; href: string }[];
    fallback: string;
};

function WorkspaceIcon({ id }: { id: string | undefined }) {
    const Icon = !id ? Layers : id === "personal" ? UserRound : Building2;
    return <Icon aria-hidden="true" className="size-4" />;
}

export function WorkspaceSwitcher({ current, options, fallback }: WorkspacePicker) {
    const { isMobile } = useSidebar();
    const active = options.find((item) => item.id === current);
    const name = active?.name ?? (current ? "请选择工作空间" : fallback);
    // Reload the portal layout, including server-side permissions and read-only notices.
    if (!options.length) return null;
    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger
                        aria-label={`切换工作空间，当前：${name}`}
                        render={
                            <SidebarMenuButton
                                size="lg"
                                className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
                            />
                        }>
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground">
                            <WorkspaceIcon id={active?.id} />
                        </span>
                        <span className="grid min-w-0 flex-1 text-start text-sm leading-tight">
                            <span className="truncate font-medium" title={name}>
                                {name}
                            </span>
                            <span className="truncate text-xs text-muted-foreground" title={active?.subtitle}>
                                {active?.subtitle ?? "切换工作空间"}
                            </span>
                        </span>
                        <ChevronsUpDown aria-hidden="true" className="ml-auto shrink-0" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        align="start"
                        side={isMobile ? "bottom" : "right"}
                        sideOffset={4}
                        className="w-64 max-w-[calc(100vw-2rem)] rounded-lg">
                        <DropdownMenuGroup>
                            <DropdownMenuLabel>工作空间</DropdownMenuLabel>
                            {options.map((item) => (
                                <DropdownMenuItem
                                    key={item.id}
                                    className="min-h-11 gap-2 p-2"
                                    render={
                                        <a
                                            data-portal-full-navigation="true"
                                            href={item.href}
                                            aria-current={current === item.id ? "true" : undefined}
                                        />
                                    }>
                                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md border">
                                        <WorkspaceIcon id={item.id} />
                                    </span>
                                    <span className="grid min-w-0 flex-1 leading-tight">
                                        <span className="truncate" title={item.name}>
                                            {item.name}
                                        </span>
                                        <span className="truncate text-xs text-muted-foreground">{item.subtitle}</span>
                                    </span>
                                    {current === item.id && <Check aria-hidden="true" className="size-4 shrink-0" />}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
                <noscript>
                    {options.map((item) => (
                        <a className="block py-2" key={item.id} data-portal-full-navigation="true" href={item.href}>
                            {item.name}
                        </a>
                    ))}
                </noscript>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
