import { workspacePath, workspaceFetch } from "@zentrix/package-api_client/workspace-path";
import type { AccountWorkspace } from "@zentrix/package-api_client/types";

export const WORKSPACE_HEADER = "x-student-workspace";

export function studentWorkspace(workspaces: AccountWorkspace[], id: string) {
    return workspaces.find(
        (item) =>
            item.id === id &&
            item.portals.includes("student") &&
            (id === "personal" ? item.kind === "personal" : id.startsWith("org:") && item.kind === "organization")
    );
}

export const portalHref = workspacePath;

export function studentFetch(baseUrl: string, workspace: string, transport: typeof fetch = fetch): typeof fetch {
    return workspaceFetch(baseUrl, workspace, "student", transport);
}
