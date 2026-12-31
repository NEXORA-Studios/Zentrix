import { redirect } from "next/navigation";
import { siteChangePasswordUrl, siteLoginUrl, siteProfileUrl } from "@zentrix/package-api_client/server";
import { workspacePath } from "@zentrix/package-api_client/workspace-path";

import { createRequestApi } from "@/lib/api";
import { managedOrganizations } from "@/lib/workspace";

export default async function Page() {
    const session = createRequestApi();
    let profile = null;
    try {
        profile = await session.profile();
    } catch {
        redirect(siteLoginUrl("admin", "unavailable"));
    }
    if (!profile) redirect(siteLoginUrl("admin"));
    if (profile.must_change_password) redirect(siteChangePasswordUrl("admin"));
    try {
        const { workspaces } = await session.api.auth.workspaces();
        const target = managedOrganizations(workspaces)[0];
        if (target) redirect(workspacePath("", target.id));
    } catch {
        // fall through to the profile chooser
    }
    redirect(siteProfileUrl("admin"));
}
