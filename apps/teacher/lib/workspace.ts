import { workspacePath, workspaceFetch } from "@zentrix/package-api_client/workspace-path";
import type {
    AccountWorkspace,
    TeacherClassList,
    TeacherRegistrationKey,
    TeacherWorkspace,
} from "@zentrix/package-api_client/types";

const organizationId = /^(?:org:)?([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i;

// Raw UUIDs were emitted by the original class selector. Never treat an invalid selection as absent.
export function teacherWorkspaceId(value: string | string[] | undefined) {
    if (value === undefined || value === "personal") return value;
    const match = typeof value === "string" && organizationId.exec(value);
    return match ? `org:${match[1]!.toLowerCase()}` : null;
}

export const WORKSPACE_HEADER = "x-teacher-workspace";

export const portalHref = workspacePath;

export function teacherFetch(baseUrl: string, workspace: string, transport: typeof fetch = fetch): typeof fetch {
    return workspaceFetch(baseUrl, workspace, "teacher", transport);
}

export function classWorkspaceId(choice: TeacherWorkspace) {
    return choice.workspaceType === "personal" ? "personal" : `org:${choice.organizationId}`;
}

export function teacherChoices(accounts: AccountWorkspace[], grants: TeacherWorkspace[]): TeacherWorkspace[] {
    // A personal learning seat is not a teaching subscription. Require the owner-specific grant too.
    const writable = new Set(grants.filter((item) => item.canCreate).map(classWorkspaceId));
    const choices: TeacherWorkspace[] = [];
    for (const { id, name, kind, portals, entitlement } of accounts) {
        if (!portals.includes("teacher")) continue;
        const canCreate =
            writable.has(id) && entitlement?.readOnly === false && ["active", "trial"].includes(entitlement.status);
        if (kind === "personal" && id === "personal") {
            choices.push({ workspaceType: "personal", organizationId: null, name, canCreate });
        } else if (kind === "organization" && id.startsWith("org:") && teacherWorkspaceId(id) === id) {
            choices.push({ workspaceType: "organization", organizationId: id.slice(4), name, canCreate });
        }
    }
    return choices;
}

export async function loadTeacherAccess(
    loadDirectory: () => Promise<AccountWorkspace[]>,
    loadGrants: () => Promise<TeacherWorkspace[]>
) {
    const [directory, grants] = await Promise.allSettled([loadDirectory(), loadGrants()]);
    const accounts = directory.status === "fulfilled" ? directory.value : undefined;
    return {
        status: directory.status === "fulfilled" && grants.status === "fulfilled" ? "ready" as const : "unavailable" as const,
        directory: accounts,
        choices: teacherChoices(accounts ?? [], grants.status === "fulfilled" ? grants.value : []),
    };
}

type Authority = "enabled" | "disabled" | "unavailable";

export function teacherAuthorization(access: Awaited<ReturnType<typeof loadTeacherAccess>> | undefined, workspace?: string): Authority {
    if (access?.status !== "ready") return "unavailable";
    const choices = access.choices.filter((item) => !workspace || classWorkspaceId(item) === workspace);
    if (choices.some((item) => item.canCreate)) return "enabled";
    if (choices.some((item) => {
        const entitlement = access.directory?.find((account) => account.id === classWorkspaceId(item))?.entitlement;
        return !entitlement || entitlement.status === "unavailable";
    })) return "unavailable";
    return "disabled";
}

export function teacherClassWorkspaceId(item: TeacherClassList["classes"][number]) {
    return item.workspaceType === "organization" ? `org:${item.organizationId}` : "personal";
}

export async function loadRegistrationKeys(authorization: Authority, load: () => Promise<TeacherRegistrationKey[]>): Promise<{ status: "ready" | "disabled" | "unavailable"; keys: TeacherRegistrationKey[] }> {
    if (authorization !== "enabled") return { status: authorization, keys: [] };
    try {
        return { status: "ready" as const, keys: await load() };
    } catch {
        return { status: "unavailable" as const, keys: [] };
    }
}

export function scopeClasses(
    list: TeacherClassList,
    keys: TeacherRegistrationKey[],
    selected: TeacherWorkspace,
    userId: string
) {
    const classes = list.classes.filter((item) =>
        selected.workspaceType === "organization"
            ? item.workspaceType === "organization" && item.organizationId === selected.organizationId
            : item.organizationId === null &&
              (item.workspaceType === "legacy" || (item.workspaceType === "personal" && item.personalOwnerId === userId))
    );
    const ids = new Set(classes.map((item) => item.id));
    return {
        data: { classes, assignableVersions: selected.canCreate ? list.assignableVersions : [] },
        keys: selected.canCreate ? keys.filter((key) => ids.has(key.classId)) : [],
    };
}
