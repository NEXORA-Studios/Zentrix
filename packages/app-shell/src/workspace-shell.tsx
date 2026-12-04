import { Avatar, AvatarFallback } from "@zentrix/ui/components/avatar";
import { Badge } from "@zentrix/ui/components/badge";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
} from "@zentrix/ui/components/sidebar";
import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { LocaleToggle } from "@zentrix/translation";
import type { ReactNode } from "react";
import { ThemeToggle } from "./theme-provider";

export interface WorkspaceNavItem {
    label: string;
    href: string;
    icon: LucideIcon;
    badge?: string;
}

export interface WorkspaceShellProps {
    workspace: string;
    roleLabel: string;
    activeHref: string;
    items: WorkspaceNavItem[];
    children: ReactNode;
}

export function WorkspaceShell({ workspace, roleLabel, activeHref, items, children }: WorkspaceShellProps) {
    const t = useTranslations("Shell");

    return (
        <SidebarProvider className="z-shell">
            <a className="z-skip-link" href="#main-content">
                {t("skip")}
            </a>
            <aside className="z-sidebar" aria-label={`${workspace} ${t("nav")}`}>
                <Sidebar collapsible="none" className="min-h-0 w-full flex-1">
                    <SidebarHeader>
                        <a className="z-brand" href="/" aria-label={`${workspace}${t("homeSuffix")}`}>
                            <span className="z-brand-mark" aria-hidden="true">
                                Z
                            </span>
                            <span className="z-brand-name">ZENTRIX</span>
                        </a>
                    </SidebarHeader>
                    <SidebarContent>
                        <SidebarGroup>
                            <SidebarGroupLabel className="mt-4">{workspace}</SidebarGroupLabel>
                            <nav aria-label={t("nav")}>
                                <SidebarMenu>
                                    {items.map(({ label, href, icon: Icon, badge }) => {
                                        const current = href === activeHref;
                                        return (
                                            <SidebarMenuItem key={href}>
                                                <SidebarMenuButton
                                                    className="min-h-11"
                                                    isActive={current}
                                                    render={<a href={href} aria-current={current ? "page" : undefined} />}>
                                                    <Icon aria-hidden="true" />
                                                    <span>{label}</span>
                                                    {badge ? (
                                                        <Badge variant="secondary" className="ms-auto">
                                                            {badge}
                                                        </Badge>
                                                    ) : null}
                                                </SidebarMenuButton>
                                            </SidebarMenuItem>
                                        );
                                    })}
                                </SidebarMenu>
                            </nav>
                        </SidebarGroup>
                    </SidebarContent>
                    <SidebarFooter className="z-sidebar-footer flex-row">
                        <Avatar aria-hidden="true">
                            <AvatarFallback>{roleLabel.slice(0, 1)}</AvatarFallback>
                        </Avatar>
                        <div className="z-role-copy">
                            <span>{t("workspaceLabel")}</span>
                            <strong>{roleLabel}</strong>
                        </div>
                    </SidebarFooter>
                </Sidebar>
            </aside>
            <div className="z-main-column">
                <header className="z-topbar">
                    <div className="z-mobile-brand-row">
                        <a className="z-brand z-brand-mobile" href="/">
                            <span className="z-brand-mark" aria-hidden="true">
                                Z
                            </span>
                            <span className="z-brand-name">ZENTRIX</span>
                        </a>
                        <span className="z-mobile-role">{roleLabel}</span>
                    </div>
                    <div className="z-display-controls" aria-label={t("settings")}>
                        <span className="z-control-label">{t("theme")}</span>
                        <ThemeToggle />
                        <LocaleToggle />
                    </div>
                </header>
                <main className="z-main" id="main-content" tabIndex={-1}>
                    {children}
                </main>
                <nav className="z-mobile-nav" aria-label={t("nav")}>
                    <SidebarMenu className="flex-row">
                        {items.map(({ label, href, icon: Icon, badge }) => {
                            const current = href === activeHref;
                            return (
                                <SidebarMenuItem key={href} className="min-w-0 flex-1">
                                    <SidebarMenuButton
                                        className="h-auto min-h-11 flex-col justify-center gap-1 p-1 text-center text-xs leading-tight [&>span:last-child]:overflow-visible [&>span:last-child]:text-center [&>span:last-child]:wrap-break-word [&>span:last-child]:text-clip [&>span:last-child]:whitespace-normal"
                                        isActive={current}
                                        render={<a href={href} aria-current={current ? "page" : undefined} />}>
                                        <Icon aria-hidden="true" />
                                        <span>
                                            {label}
                                            {badge ? <span className="sr-only"> ({badge})</span> : null}
                                        </span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            );
                        })}
                    </SidebarMenu>
                </nav>
            </div>
        </SidebarProvider>
    );
}
