import type { AccountWorkspace } from "@zentrix/package-api_client/types";

export const WORKSPACE_HEADER = "x-admin-workspace";

const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export function managedOrganizations(workspaces: AccountWorkspace[]) {
    return workspaces.filter(
        (space) =>
            space.kind === "organization" &&
            space.isManager &&
            space.portals.includes("admin") &&
            space.id.startsWith("org:") &&
            uuid.test(space.id.slice(4))
    );
}

export function selectManagerWorkspace(choices: AccountWorkspace[], requested: string | null | undefined) {
    // Preserve the workbench's original oldest-manager ordering on unscoped visits.
    if (requested === undefined && choices.length) return undefined;
    return choices.find((item) => item.id === requested)?.id ?? null;
}

// undefined means an unscoped request; null means an invalid or ambiguous explicit request.
export function adminWorkspaceId(workspace?: string | string[], organizationId?: string | string[]) {
    if (workspace === undefined && organizationId === undefined) return undefined;
    if (organizationId !== undefined && (typeof organizationId !== "string" || !uuid.test(organizationId))) return null;
    const legacy = organizationId ? `org:${organizationId.toLowerCase()}` : undefined;
    if (workspace === undefined) return legacy;
    if (typeof workspace !== "string" || !workspace.startsWith("org:") || !uuid.test(workspace.slice(4))) return null;
    const canonical = workspace.toLowerCase();
    return legacy && legacy !== canonical ? null : canonical;
}
