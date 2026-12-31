import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteProfileUrl } from "@zentrix/package-api_client/server";
import { PortalShell } from "@zentrix/package-app_shell";

import { signOutAction } from "@/app/actions/auth";
import { portalMenu } from "@/lib/portal-menu";
import { requireAdmin } from "@/lib/admin-session";

export const metadata: Metadata = { title: "平台运维端 · 泽拓计划" };

export default async function PortalLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ workspace: string }>;
}) {
    if ((await params).workspace !== "console") notFound();
    const { profile } = await requireAdmin();

    return (
        <PortalShell
            detailLabels={[
                { match: "/lessons/", label: "章节详情" },
                { match: "/tasks/", label: "实训详情" },
                { match: "/courses/", label: "版本审核" },
                { match: "/classes/", label: "班级详情" },
                { match: "/organizations/", label: "组织详情" },
                { match: "/runtime/environments/", label: "环境详情" },
            ]}
            logoSrc="/images/zentrix-logo.png"
            homeHref="/workspace/console"
            menu={portalMenu}
            roleLabel="平台运维端"
            accountHref={siteProfileUrl("console")}
            signOutAction={signOutAction}
            user={{
                displayName: profile.display_name,
                username: profile.username,
                roleLabel: "平台运维",
                avatarUrl: profile.avatar_url,
            }}>
            {children}
        </PortalShell>
    );
}
