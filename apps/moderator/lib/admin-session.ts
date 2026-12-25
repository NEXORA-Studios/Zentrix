import "server-only";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/api-client";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/api-client/server";
import { createRequestApi } from "@/lib/api";

async function verifyAdministrator() {
    const session = createRequestApi();
    let profile;
    try {
        profile = await session.profile();
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 0 || error.code === "unavailable")) {
            redirect(siteLoginUrl("moderator", "unavailable"));
        }
        redirect(siteLoginUrl("moderator"));
    }
    if (!profile) redirect(siteLoginUrl("moderator"));
    const roles = profile.roles ?? [profile.role];
    if (!roles.includes("admin")) {
        redirect(siteLoginUrl("moderator", "wrong-role"));
    }
    return { ...session, profile };
}

export async function requireAdmin() {
    const session = await verifyAdministrator();
    if (session.profile.must_change_password) redirect(siteChangePasswordUrl("moderator"));
    return session;
}

export async function requireAdminPasswordChange() {
    const session = await verifyAdministrator();
    if (!session.profile.must_change_password) redirect("/");
    return session;
}
