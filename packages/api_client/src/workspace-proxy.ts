import { splitWorkspacePath, workspaceIdFromSegment, workspacePath, workspaceSegment } from "@zentrix/package-api_client/workspace-path";

type WorkspaceRoute = { kind: "invalid" | "unscoped" } | { kind: "redirect"; url: URL } | { kind: "scoped"; id: string };

export function routeWorkspace(
    url: URL,
    {
        root,
        legacy,
        allow,
        legacyKeys = ["workspace"],
    }: {
        root: "/profile";
        legacy: (query: URLSearchParams) => string | null | undefined;
        allow: (id: string) => boolean;
        legacyKeys?: string[];
    }
): WorkspaceRoute {
    const selected = legacy(url.searchParams);
    if (url.pathname === "/workspace" || url.pathname.startsWith("/workspace/")) {
        const scope = splitWorkspacePath(url.pathname);
        if (!scope || !allow(scope.id) || selected !== undefined) return { kind: "invalid" };
        if (scope.path === "/") {
            url.pathname = workspacePath(root, scope.id);
            return { kind: "redirect", url };
        }
        if (scope.path !== root) return { kind: "invalid" };
        return { kind: "scoped", id: scope.id };
    }
    if (selected !== undefined) {
        if (url.pathname !== root || selected === null || !allow(selected) || !workspaceSegment(selected)) {
            return { kind: "invalid" };
        }
        for (const key of legacyKeys) url.searchParams.delete(key);
        url.pathname = workspacePath(url.pathname, selected);
        return { kind: "redirect", url };
    }
    return { kind: "unscoped" };
}

function normalizeWorkspaceId(id: string): string | null {
    if (id === "personal" || id === "platform") return id;
    if (id.startsWith("org:")) return workspaceSegment(id) ? id.toLowerCase() : null;
    return workspaceIdFromSegment(id) ?? null;
}

export function queryWorkspace(
    query: URLSearchParams,
    normalize: (id: string) => string | null = normalizeWorkspaceId
) {
    const ids = query.getAll("workspace");
    if (!ids.length) return undefined;
    if (ids.length !== 1 || !ids[0]) return null;
    return normalize(ids[0]);
}
