import "server-only";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/package-api_client";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/package-api_client/server";
import { createRequestApi } from "@/lib/api";

async function verifyAdministrator() {
    const session = createRequestApi();
    let profile;
    try {
        profile = await session.profile();
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 0 || error.code === "unavailable")) {
            redirect(siteLoginUrl("console", "unavailable"));
        }
        redirect(siteLoginUrl("console"));
    }
    if (!profile) redirect(siteLoginUrl("console"));
    const roles = profile.roles ?? [profile.role];
    if (!roles.includes("console")) {
        redirect(siteLoginUrl("console", "wrong-role"));
    }
    return { ...session, profile };
}

export async function requireAdmin() {
    const session = await verifyAdministrator();
    if (session.profile.must_change_password) redirect(siteChangePasswordUrl("console"));
    return session;
}

export async function requireAdminPasswordChange() {
    const session = await verifyAdministrator();
    if (!session.profile.must_change_password) redirect("/");
    return session;
}
