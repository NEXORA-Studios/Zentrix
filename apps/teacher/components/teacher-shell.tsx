"use client";

import { PortalShell } from "@zentrix/package-app_shell";
import type { ComponentProps, ReactNode } from "react";
import { teacherMenu } from "@/lib/portal-menu";
import { portalHref } from "@/lib/workspace";

export function TeacherShell({
    accountHref,
    accountNotice,
    workspace,
    options,
    children,
    ...props
}: Omit<ComponentProps<typeof PortalShell>, "menu" | "workspacePicker"> & {
    workspace: string | undefined;
    accountNotice: ReactNode;
    options: NonNullable<ComponentProps<typeof PortalShell>["workspacePicker"]>["options"];
}) {
    const homeHref = portalHref("/portal", workspace);
    const menu = teacherMenu(workspace);
    return (
        <PortalShell
            {...props}
            workspacePicker={{ current: workspace, options, fallback: "全部教学空间" }}
            homeHref={homeHref}
            accountHref={workspace ? portalHref("/portal/profile", workspace) : accountHref}
            menu={menu}>
            {accountNotice}
            {children}
        </PortalShell>
    );
}
