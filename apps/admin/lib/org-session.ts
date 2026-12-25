import "server-only";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/package-api_client";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/package-api_client/server";
import { createRequestApi } from "@/lib/api";

async function verifyOrganizationAdmin() {
    const session = createRequestApi();
    let profile;
    try {
        profile = await session.profile();
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 0 || error.code === "unavailable")) {
            redirect(siteLoginUrl("admin", "unavailable"));
        }
        redirect(siteLoginUrl("admin"));
    }
    if (!profile) redirect(siteLoginUrl("admin"));
    const roles = profile.roles ?? [profile.role];
    if (!roles.includes("admin")) redirect(siteLoginUrl("admin", "wrong-role"));
    return { ...session, profile };
}

export async function requireOrgAdmin() {
    const session = await verifyOrganizationAdmin();
    if (session.profile.must_change_password) redirect(siteChangePasswordUrl("admin"));
    return session;
}
