import type { AppKey, Profile, Role } from "@zentrix/package-api_client/types";

import { entryPoints } from "./entry-points";

export const PORTAL_ROLES: Record<AppKey, Role> = {
    student: "student",
    teacher: "teacher",
    admin: "admin",
    console: "console",
};

export const PORTAL_LABELS: Record<AppKey, string> = {
    student: "学员端",
    teacher: "教师端",
    admin: "组织管理端",
    console: "平台运维端",
};

export function isPortal(value: unknown): value is AppKey {
    return value === "student" || value === "teacher" || value === "admin" || value === "console";
}

/** 按展示优先级列出账号可进入的端。 */
export function allowedPortals(profile: Pick<Profile, "role" | "roles">): AppKey[] {
    const roles = profile.roles ?? [profile.role];
    const allowed: AppKey[] = ["teacher", "student", "admin", "console"];
    return allowed.filter((portal) => roles.includes(PORTAL_ROLES[portal]));
}

export function portalUrl(portal: AppKey): string {
    return entryPoints[portal];
}

export function roleToPortal(role: Role): AppKey | null {
    if (role === "teacher") return "teacher";
    if (role === "student") return "student";
    if (role === "admin") return "admin";
    if (role === "console") return "console";
    return null;
}
