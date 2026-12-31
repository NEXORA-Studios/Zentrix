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
        redirect(siteLoginUrl("student", "unavailable"));
    }
    if (!profile) redirect(siteLoginUrl("student"));
    if (profile.must_change_password) redirect(siteChangePasswordUrl("student"));
    try {
        const { workspaces } = await session.api.auth.workspaces();
        const target = workspaces.find((workspace) => workspace.portals.includes("student"));
        if (target) redirect(workspacePath("", target.id));
    } catch {
        // fall through to the profile chooser
    }
    redirect(siteProfileUrl("student"));
}
