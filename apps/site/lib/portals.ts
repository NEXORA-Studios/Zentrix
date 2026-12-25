import type { AppKey, Role } from "@zentrix/api-client/types";

import { entryPoints } from "./entry-points";

export const PORTAL_ROLES: Record<AppKey, Role> = {
    student: "student",
    teacher: "teacher",
    moderator: "admin",
};

export const PORTAL_LABELS: Record<AppKey, string> = {
    student: "学员端",
    teacher: "教师端",
    moderator: "管理端",
};

export function isPortal(value: unknown): value is AppKey {
    return value === "student" || value === "teacher" || value === "moderator";
}

/** 按展示优先级列出账号可进入的子站。 */
export function allowedPortals(roles: Role[]): AppKey[] {
    return (["teacher", "student", "moderator"] as AppKey[]).filter((portal) => roles.includes(PORTAL_ROLES[portal]));
}

export function portalUrl(portal: AppKey): string {
    return entryPoints[portal];
}

export function roleToPortal(role: Role): AppKey | null {
    if (role === "teacher") return "teacher";
    if (role === "student") return "student";
    if (role === "admin") return "moderator";
    return null;
}
