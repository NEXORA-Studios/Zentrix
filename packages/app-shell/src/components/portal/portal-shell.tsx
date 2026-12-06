"use client";

import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import BranchedMenu, { type BranchedMenuItem } from "@zentrix/ui/components/BranchedMenu";
import { Avatar, AvatarFallback } from "@zentrix/ui/components/avatar";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@zentrix/ui/components/breadcrumb";
import { Separator } from "@zentrix/ui/components/separator";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarProvider,
    SidebarTrigger,
    useSidebar,
} from "@zentrix/ui/components/sidebar";

import { ThemeToggle } from "../theme/theme-toggle";

export type PortalShellProps = {
    children: ReactNode;
    roleLabel: string;
    menu: BranchedMenuItem[];
    user: { displayName: string; username: string; roleLabel: string };
    logoSrc: string;
    homeHref?: string;
};

export function PortalShell(props: PortalShellProps) {
    return (
        <SidebarProvider>
            <PortalFrame {...props} />
        </SidebarProvider>
    );
}

function PortalFrame({ children, roleLabel, menu, user, logoSrc, homeHref = "/portal" }: PortalShellProps) {
    const pathname = usePathname();
    const router = useRouter();
    const { setOpenMobile } = useSidebar();
    const entries = menu.flatMap(
        (group) => group.children ?? (group.value ? [{ value: group.value, label: group.label }] : [])
    );
    const current = entries.find((item) => item.value === pathname);
    const group = menu.find((item) => item.children?.some((child) => child.value === pathname));
    const crumbs: { label: string; href?: string }[] = [
        { label: roleLabel, href: homeHref },
        ...(group ? [{ label: group.label }] : []),
        { label: current?.label ?? "工作台" },
    ];

    return (
        <>
            <a
                className="sr-only rounded-md bg-background px-4 py-3 focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50"
                href="#portal-content">
                跳至主要内容
            </a>
            <Sidebar aria-label={`${roleLabel}侧栏`}>
                <SidebarHeader className="p-5">
                    <Link
                        className="flex min-h-11 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                        href={homeHref}
                        onClick={() => setOpenMobile(false)}>
                        <img alt="" className="size-9 shrink-0 rounded-lg" height={36} src={logoSrc} width={36} />
                        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1">
                            <span className="text-sm font-semibold tracking-tight">泽拓计划</span>
                            <span className="text-xs text-muted-foreground">/ {roleLabel}</span>
                        </span>
                    </Link>
                </SidebarHeader>
                <SidebarContent className="px-5 py-5">
                    <BranchedMenu
                        activeValue={pathname}
                        ariaLabel={`${roleLabel}主导航`}
                        className="w-full"
                        color="var(--sidebar-foreground)"
                        accentColor="var(--sidebar-primary)"
                        lineColor="var(--sidebar-border)"
                        defaultOpen={menu.map((_, index) => index)}
                        items={menu}
                        rowHeight={44}
                        width={240}
                        onSelect={(value) => {
                            if (!entries.some((entry) => entry.value === value)) return;
                            router.push(value);
                            setOpenMobile(false);
                        }}
                    />
                </SidebarContent>
                <SidebarFooter className="gap-4 p-5">
                    <Separator />
                    <section aria-label="当前用户" className="flex min-w-0 items-center gap-3">
                        <Avatar size="lg">
                            <AvatarFallback>
                                {Array.from(user.displayName || user.username)
                                    .slice(0, 2)
                                    .join("")
                                    .toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <p className="truncate text-sm font-medium" title={user.displayName}>
                                {user.displayName}
                            </p>
                            <p
                                className="truncate text-xs text-muted-foreground"
                                title={`@${user.username} · ${user.roleLabel}`}>
                                @{user.username} · {user.roleLabel}
                            </p>
                        </div>
                    </section>
                </SidebarFooter>
            </Sidebar>
            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 flex min-h-16 shrink-0 items-center justify-between gap-3 border-b bg-background px-4 md:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        <SidebarTrigger aria-label="展开或收起侧栏" className="size-11 md:hidden" />
                        <Breadcrumb aria-label="面包屑导航">
                            <BreadcrumbList>
                                {crumbs.map((crumb, index) => (
                                    <Fragment key={`${index}-${crumb.label}`}>
                                        {index > 0 ? <BreadcrumbSeparator /> : null}
                                        <BreadcrumbItem>
                                            {index === crumbs.length - 1 ? (
                                                <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                                            ) : crumb.href ? (
                                                <BreadcrumbLink render={<Link href={crumb.href} />}>
                                                    {crumb.label}
                                                </BreadcrumbLink>
                                            ) : (
                                                <span>{crumb.label}</span>
                                            )}
                                        </BreadcrumbItem>
                                    </Fragment>
                                ))}
                            </BreadcrumbList>
                        </Breadcrumb>
                    </div>
                    <ThemeToggle className="size-11 shrink-0" />
                </header>
                <main aria-label="主要内容" className="flex-1 outline-none" id="portal-content" tabIndex={-1}>
                    {children}
                </main>
            </div>
        </>
    );
}
