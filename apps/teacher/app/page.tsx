import { redirect } from "next/navigation";
import { siteChangePasswordUrl, siteLoginUrl, siteProfileUrl } from "@zentrix/package-api_client/server";
import { workspacePath } from "@zentrix/package-api_client/workspace-path";

import { createRequestApi } from "@/lib/api";

export default async function Page() {
    const session = createRequestApi();
    let profile = null;
    try {
        profile = await session.profile();
    } catch {
        redirect(siteLoginUrl("teacher", "unavailable"));
    }
    if (!profile) redirect(siteLoginUrl("teacher"));
    if (profile.must_change_password) redirect(siteChangePasswordUrl("teacher"));
    try {
        const { workspaces } = await session.api.auth.workspaces();
        const target =
            workspaces.find((workspace) => workspace.id === "personal" && workspace.portals.includes("teacher")) ??
            workspaces.find((workspace) => workspace.portals.includes("teacher"));
        if (target) redirect(workspacePath("", target.id));
    } catch {
        // fall through to the profile chooser
    }
    redirect(siteProfileUrl("teacher"));
}
