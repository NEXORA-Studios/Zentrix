import { NextResponse, type NextRequest } from "next/server";
import { routeWorkspace } from "@zentrix/package-api_client/workspace-proxy";
import { adminWorkspaceId, WORKSPACE_HEADER } from "./lib/workspace";

export function proxy(request: NextRequest) {
    const route = routeWorkspace(new URL(request.url), {
        root: "/portal",
        legacy: (query) => {
            const read = (key: string) => {
                const values = query.getAll(key);
                return values.length > 1 ? values : values[0];
            };
            return adminWorkspaceId(read("workspace"), read("organizationId"));
        },
        legacyKeys: ["workspace", "organizationId"],
        allow: (id) => id.startsWith("org:"),
    });
    if (route.kind === "invalid") return new NextResponse(null, { status: 404 });
    if (route.kind === "redirect") return NextResponse.redirect(route.url);
    const headers = new Headers(request.headers);
    headers.delete(WORKSPACE_HEADER);
    if (route.kind === "scoped") headers.set(WORKSPACE_HEADER, route.id);
    return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/portal/:path*", "/workspace/:path*"] };
