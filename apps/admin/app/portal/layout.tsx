import type { Metadata } from "next";
import { siteProfileUrl } from "@zentrix/package-api_client/server";
import { PortalShell } from "@zentrix/package-app_shell";

import { signOutAction } from "@/app/actions/auth";
import { portalMenu } from "@/lib/portal-menu";
import { requireOrgAdmin } from "@/lib/org-session";

export const metadata: Metadata = { title: "组织管理端 · 泽拓计划" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
    const { profile } = await requireOrgAdmin();

    return (
        <PortalShell
            roleLabel="组织管理端"
            accountHref={siteProfileUrl("admin")}
            logoSrc="/images/zentrix-logo.png"
            menu={portalMenu}
            signOutAction={signOutAction}
            user={{
                displayName: profile.display_name,
                username: profile.username,
                roleLabel: "组织管理员",
                avatarUrl: profile.avatar_url,
            }}>
            {children}
        </PortalShell>
    );
}
