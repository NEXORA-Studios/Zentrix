import "server-only";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/package-api_client";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/package-api_client/server";
import { createRequestApi } from "@/lib/api";

async function getTeacherSession() {
    const session = createRequestApi();
    let profile;
    try {
        profile = await session.profile();
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 0 || error.code === "unavailable")) {
            redirect(siteLoginUrl("teacher", "unavailable"));
        }
        redirect(siteLoginUrl("teacher"));
    }
    if (!profile) redirect(siteLoginUrl("teacher"));
    const roles = profile.roles ?? [profile.role];
    if (!roles.includes("teacher")) {
        redirect(siteLoginUrl("teacher", "wrong-role"));
    }
    return { ...session, profile };
}

export async function requireTeacher(options: { allowPasswordChange?: boolean } = {}) {
    const session = await getTeacherSession();
    if (session.profile.must_change_password && !options.allowPasswordChange) redirect(siteChangePasswordUrl("teacher"));
    return session;
}
