import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { classWorkspaceId, loadTeacherAccess, teacherAuthorization, teacherWorkspaceId, WORKSPACE_HEADER } from "./workspace";
import { ApiClientError } from "@zentrix/package-api_client";
import { siteChangePasswordUrl, siteLoginUrl } from "@zentrix/package-api_client/server";
import { createRequestApi } from "@/lib/api";

import type { RequestApi } from "./api";

export const loadTeacherDirectory = cache(async (api: RequestApi["api"]) => (await api.auth.workspaces()).workspaces);

const loadAccess = cache((api: RequestApi["api"]) =>
    loadTeacherAccess(() => loadTeacherDirectory(api), async () => (await api.teacher.workspaces()).workspaces)
);

const teacherSession = cache(async (allowPasswordChange: boolean) => {
    const workspace = teacherWorkspaceId((await headers()).get(WORKSPACE_HEADER) ?? undefined);
    if (workspace === null) notFound();
    const session = createRequestApi(workspace);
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
    if (profile.must_change_password && !allowPasswordChange) redirect(siteChangePasswordUrl("teacher"));
    if (allowPasswordChange) return { ...session, profile, workspace, access: undefined, selected: undefined };

    const access = await loadAccess(session.api);
    const selected = access.choices.find((item) => classWorkspaceId(item) === workspace);
    if (workspace && access.directory && !selected) notFound();
    return { ...session, profile, workspace, access, selected };
});

export function requireTeacher({ allowPasswordChange = false } = {}) {
    return teacherSession(allowPasswordChange);
}

export async function requireTeacherWrite(personalCourse = false) {
    const session = await requireTeacher();
    const { access, workspace } = session;
    const target = personalCourse ? "personal" : workspace;
    if ((personalCourse && workspace && workspace !== target) || teacherAuthorization(access, target) !== "enabled") return null;
    return session;
}
