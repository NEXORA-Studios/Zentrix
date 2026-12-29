import { workspaceOptions } from "@zentrix/package-api_client/entitlement";
import type { AccountWorkspace, Profile } from "@zentrix/package-api_client/types";
import { workspacePath } from "@zentrix/package-api_client/workspace-path";
import { siteProfileUrl } from "@zentrix/package-api_client/server";
import { PortalShell } from "@zentrix/package-app_shell";

import { signOutAction } from "@/app/actions/auth";
import { portalMenu } from "@/lib/portal-menu";
export function AdminShell({
    children,
    profile,
    choices,
    workspace,
}: {
    children: React.ReactNode;
    profile: Profile;
    choices: AccountWorkspace[];
    workspace?: string;
}) {
    const homeHref = workspacePath("/portal", workspace);

    return (
        <PortalShell
            workspacePicker={{ current: workspace, options: workspaceOptions(choices, "admin"), fallback: "请选择组织" }}
            roleLabel="组织管理端"
            homeHref={homeHref}
            accountHref={siteProfileUrl("admin", workspace)}
            logoSrc="/images/zentrix-logo.png"
            menu={portalMenu(homeHref)}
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
