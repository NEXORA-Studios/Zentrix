import type { Metadata } from "next";
import { PortalShell } from "@zentrix/app-shell";

import { signOutAction } from "@/app/actions/auth";
import { portalMenu } from "@/lib/portal-menu";
import { requireAdmin } from "@/lib/admin-session";

export const metadata: Metadata = { title: "管理端 · 泽拓计划" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
    const { profile } = await requireAdmin();

    return (
        <PortalShell
            detailLabels={[{ match: "/courses/", label: "版本审核" }]}
            logoSrc="/images/zentrix-logo.png"
            menu={portalMenu}
            roleLabel="管理端"
            accountHref="/portal/profile"
            signOutAction={signOutAction}
            user={{ displayName: profile.display_name, username: profile.username, roleLabel: "管理员" }}>
            {children}
        </PortalShell>
    );
}
