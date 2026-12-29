"use client";

import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import BranchedMenu, { type BranchedMenuItem } from "@zentrix/package-shadcn_ui/components/BranchedMenu";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@zentrix/package-shadcn_ui/components/breadcrumb";
import { Separator } from "@zentrix/package-shadcn_ui/components/separator";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarProvider,
    SidebarTrigger,
    useSidebar,
} from "@zentrix/package-shadcn_ui/components/sidebar";

import { canLeavePortal } from "./before-portal-leave";
import { matchPortalMenu } from "./match-portal-menu";
import { WorkspaceSwitcher, type WorkspacePicker } from "./workspace-switcher";
import { PortalUserMenu } from "./portal-user-menu";
import { ThemeToggle } from "../theme/theme-toggle";

export type PortalDetailLabel = { match: string; label: string };

export type PortalShellProps = {
    children: ReactNode;
    roleLabel: string;
    menu: BranchedMenuItem[];
    workspacePicker?: WorkspacePicker;
    user: { displayName: string; username: string; roleLabel: string; avatarUrl?: string | null };
    logoSrc: string;
    homeHref?: string;
    accountHref: string;
    signOutAction?: () => Promise<void>;
    /** 子页面（如课时、编辑页）在面包屑最后一项显示的标签，按路径片段匹配。 */
    detailLabels?: PortalDetailLabel[];
};

const DEFAULT_DETAIL_LABELS: PortalDetailLabel[] = [
    { match: "/lessons/", label: "课时学习" },
    { match: "/tasks/", label: "项目实训" },
];

export function PortalShell(props: PortalShellProps) {
    return (
        <SidebarProvider>
            <PortalFrame {...props} />
        </SidebarProvider>
    );
}

function PortalFrame({
    children,
    roleLabel,
    menu,
    workspacePicker,
    user,
    logoSrc,
    homeHref = "/portal",
    accountHref,
    signOutAction,
    detailLabels = DEFAULT_DETAIL_LABELS,
}: PortalShellProps) {
    const pathname = usePathname();
    const router = useRouter();
    const { setOpenMobile } = useSidebar();
    const hasWorkspacePicker = workspacePicker && workspacePicker.options.length > 0;
    const entries = menu.flatMap(
        (group) => group.children ?? (group.value ? [{ value: group.value, label: group.label }] : [])
    );
    const { current, isDetailRoute } = matchPortalMenu(entries, pathname);
    const group = menu.find((item) => item.children?.some((child) => child.value === current?.value));
    const detailLabel = detailLabels.find((item) => pathname.includes(item.match))?.label ?? "课程目录";
    const crumbs: { label: string; href?: string }[] = [
        { label: roleLabel, href: homeHref },
        ...(group ? [{ label: group.label }] : []),
        ...(current ? [{ label: current.label, href: isDetailRoute ? current.value : undefined }] : []),
        ...(!current
            ? [{ label: pathname === accountHref ? "个人中心" : "工作台" }]
            : isDetailRoute
              ? [{ label: detailLabel }]
              : []),
    ];

    return (
        <>
            <a
                className="sr-only rounded-md bg-background px-4 py-3 focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50"
                href="#portal-content">
                跳至主要内容
            </a>
            <Sidebar aria-label={`${roleLabel}侧栏`}>
                <SidebarHeader className={hasWorkspacePicker ? "px-5 pt-5 pb-0" : "p-5"}>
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
                    {hasWorkspacePicker && (
                        <div className="-mx-2 mt-1 border-y border-sidebar-border py-3">
                            <WorkspaceSwitcher {...workspacePicker} />
                        </div>
                    )}
                </SidebarHeader>
                <SidebarContent className={hasWorkspacePicker ? "px-5 pt-3 pb-5" : "px-5 py-5"}>
                    <BranchedMenu
                        activeValue={current?.value ?? pathname}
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
                            if (value !== pathname && !canLeavePortal(document)) return;
                            router.push(value);
                            setOpenMobile(false);
                        }}
                    />
                </SidebarContent>
                <SidebarFooter className="gap-4 p-5">
                    <Separator />
                    <PortalUserMenu accountHref={accountHref} user={user} signOutAction={signOutAction} />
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
