import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { siteProfileUrl } from "@zentrix/package-api_client/server";
import { studentWorkspace, WORKSPACE_HEADER } from "./workspace";
import { ApiClientError } from "@zentrix/package-api_client";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/package-api_client/server";
import { createRequestApi } from "@/lib/api";

async function getStudentSession(workspace?: string) {
    const session = createRequestApi(workspace);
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

export const requireStudent = cache(async () => {
    const id = (await headers()).get(WORKSPACE_HEADER) ?? undefined;
    const session = await getStudentSession(id);
    if (session.profile.must_change_password) redirect(siteChangePasswordUrl("student"));
    // Unscoped bookmarks retain their legacy view. The API still authorizes every resource individually.
    if (id === undefined) return { ...session, workspace: undefined, directory: undefined };
    const { workspaces } = await session.api.auth.workspaces();
    const workspace = studentWorkspace(workspaces, id);
    if (!workspace) redirect(siteProfileUrl("student"));
    return { ...session, workspace, directory: workspaces };
});

export async function requireStudentPasswordChange() {
    const session = await getStudentSession();
    if (!session.profile.must_change_password) redirect("/");
    return session;
}
