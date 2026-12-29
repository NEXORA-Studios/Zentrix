import { workspacePath } from "@zentrix/package-api_client/workspace-path";
import type { AccountWorkspace, AppKey } from "@zentrix/package-api_client/types";

import { portalUrl } from "./portals";

export type WorkspaceQuery = string | string[] | undefined;

export function selectWorkspace(workspaces: AccountWorkspace[], requested: WorkspaceQuery, portal?: AppKey) {
    if (requested !== undefined) return workspaces.find(({ id }) => id === requested);
    return (portal && workspaces.find((item) => item.portals.includes(portal))) || workspaces[0];
}

export function profileUrl(portal: AppKey | undefined, workspace: WorkspaceQuery) {
    const query = new URLSearchParams();
    if (portal) query.set("portal", portal);
    return `${workspacePath("/profile", typeof workspace === "string" ? workspace : undefined)}${query.size ? `?${query}` : ""}#workspaces`;
}

export function workspacePortalUrl(portal: AppKey, workspace: AccountWorkspace) {
    const base = portalUrl(portal);
    if (portal === "console") return base;
    const url = new URL("/portal", base);
    url.pathname = workspacePath(url.pathname, workspace.id);
    return url.href;
}
