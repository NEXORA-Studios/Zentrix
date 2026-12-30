import { splitWorkspacePath, workspacePath, workspaceSegment } from "@zentrix/package-api_client/workspace-path";

type WorkspaceRoute = { kind: "invalid" | "unscoped" } | { kind: "redirect"; url: URL } | { kind: "scoped"; id: string };

export function routeWorkspace(
    url: URL,
    {
        root,
        legacy,
        allow,
        legacyKeys = ["workspace"],
    }: {
        root: "/portal" | "/profile";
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
        if (scope.path !== root && (root === "/profile" || !scope.path.startsWith(`${root}/`))) return { kind: "invalid" };
        return { kind: "scoped", id: scope.id };
    }
    if (selected !== undefined) {
        const inRoot = url.pathname === root || (root === "/portal" && url.pathname.startsWith(`${root}/`));
        if (!inRoot || selected === null || !allow(selected) || !workspaceSegment(selected)) return { kind: "invalid" };
        for (const key of legacyKeys) url.searchParams.delete(key);
        url.pathname = workspacePath(url.pathname, selected);
        return { kind: "redirect", url };
    }
    return { kind: "unscoped" };
}

export function queryWorkspace(query: URLSearchParams, normalize: (id: string) => string | null = (id) => id) {
    const ids = query.getAll("workspace");
    if (!ids.length) return undefined;
    if (ids.length !== 1 || !ids[0]) return null;
    return normalize(ids[0]);
}
