import "server-only";

import { redirect } from "next/navigation";
import { ApiClientError } from "@zentrix/package-api_client";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/package-api_client/server";
import { createRequestApi } from "@/lib/api";

async function getStudentSession() {
    const session = createRequestApi();
    let profile;
    try {
        profile = await session.profile();
    } catch (error) {
        if (error instanceof ApiClientError && (error.status === 0 || error.code === "unavailable")) {
            redirect(siteLoginUrl("student", "unavailable"));
        }
        redirect(siteLoginUrl("student"));
    }
    if (!profile) redirect(siteLoginUrl("student"));
    const roles = profile.roles ?? [profile.role];
    if (!roles.includes("student")) {
        redirect(siteLoginUrl("student", "wrong-role"));
    }
    return { ...session, profile };
}

export async function requireStudent() {
    const session = await getStudentSession();
    if (session.profile.must_change_password) redirect(siteChangePasswordUrl("student"));
    return session;
}

export async function requireStudentPasswordChange() {
    const session = await getStudentSession();
    if (!session.profile.must_change_password) redirect("/");
    return session;
}
