const UUID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export function workspaceIdFromSegment(segment: string): string | undefined {
    if (segment === "personal" || segment === "platform" || segment === "console") return segment;
    if (UUID.test(segment)) return `org:${segment.toLowerCase()}`;
}

export function workspaceSegment(id?: string): string | undefined {
    if (id === "personal" || id === "platform" || id === "console") return id;
    if (id?.startsWith("org:") && UUID.test(id.slice(4))) return id.slice(4).toLowerCase();
}

export function workspacePath(path: string, id?: string): string {
    const segment = workspaceSegment(id);
    return segment ? `/workspace/${segment}${path}` : path;
}

/** API 路径：`/v1/workspace/<segment><path>`，例如 `/v1/workspace/personal/student/overview`。 */
export function workspaceApiPath(path: string, id?: string): string {
    const segment = workspaceSegment(id);
    return segment ? `/v1/workspace/${segment}${path}` : path;
}

export function splitWorkspacePath(pathname: string) {
    const match = /^\/workspace\/([^/]+)(\/.*)?$/.exec(pathname);
    if (!match?.[1]) return undefined;
    const id = workspaceIdFromSegment(match[1]);
    return id ? { id, path: match[2] || "/" } : undefined;
}

export function splitApiWorkspacePath(pathname: string) {
    const match = /^\/v1\/workspace\/([^/]+)(\/.*)?$/.exec(pathname);
    if (!match?.[1]) return undefined;
    const id = workspaceIdFromSegment(match[1]);
    return id ? { id, path: match[2] || "/" } : undefined;
}

/** Scope only requests to this application's own API and route namespace. */
export function workspaceFetch(baseUrl: string, id: string, area: string, transport: typeof fetch = fetch): typeof fetch {
    const base = new URL(baseUrl);
    const root = base.pathname.replace(/\/$/, "");
    return (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input);
        if (url.origin !== base.origin || !url.pathname.startsWith(`${root}/v1/${area}/`)) return transport(input, init);
        const rest = url.pathname.slice(root.length);
        const scoped = workspaceApiPath(rest.slice(3), id);
        if (!scoped.startsWith("/v1/workspace/")) return transport(input, init);
        url.pathname = `${root}${scoped}`;
        url.searchParams.delete("workspace");
        return transport(input instanceof Request ? new Request(url, input) : url, init);
    };
}
