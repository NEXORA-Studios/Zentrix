import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { ProfileCenter } from "@zentrix/package-app_shell";

import { logoutAction } from "@/app/actions/auth";
import { updateProfileAction } from "@/app/actions/profile";
import { ROLE_LABELS, WorkspaceCard } from "@/components/workspace-card";
import type { Profile } from "@zentrix/package-api_client/types";
import { createRequestApi } from "@/lib/api";
import { isPortal, PORTAL_LABELS } from "@/lib/portals";
import { selectWorkspace, workspacePortalUrl } from "@/lib/workspaces";

export const metadata: Metadata = { title: "个人中心" };

export default async function ProfilePage({
    searchParams,
}: {
    searchParams: Promise<{ portal?: string | string[] }>;
}) {
    const { portal: rawPortal } = await searchParams;
    const workspace = (await headers()).get("x-site-workspace") ?? undefined;
    const portal = isPortal(rawPortal) ? rawPortal : undefined;

    const session = createRequestApi();
    let profile: Profile | null;
    try {
        profile = await session.profile();
    } catch {
        profile = null;
    }
    if (!profile) redirect(portal ? `/auth/login?portal=${portal}` : "/auth/login");
    if (profile.must_change_password) {
        redirect(portal ? `/auth/change-password?portal=${portal}` : "/auth/change-password");
    }

    const result = await session.api.auth.workspaces().catch(() => null);
    const selected = selectWorkspace(result?.workspaces ?? [], workspace, portal);
    const activePortal = portal && selected?.portals.includes(portal) ? portal : undefined;

    return (
        <ProfileCenter
            action={updateProfileAction}
            backHref={activePortal && selected ? workspacePortalUrl(activePortal, selected) : undefined}
            backLabel={activePortal ? `返回${PORTAL_LABELS[activePortal]}` : undefined}
            changePasswordHref={activePortal ? `/auth/change-password?portal=${activePortal}` : "/auth/change-password"}
            description="管理账号的头像、姓名、登录邮箱或 ID 与安全设置。"
            profile={profile}
            roleLabel={ROLE_LABELS[profile.role] ?? profile.role}
            signOutAction={logoutAction}>
            <WorkspaceCard portal={portal} requested={workspace} selected={selected} workspaces={result?.workspaces} />
        </ProfileCenter>
    );
}
