import { NextResponse, type NextRequest } from "next/server";
import { queryWorkspace, routeWorkspace } from "@zentrix/package-api_client/workspace-proxy";
import { teacherWorkspaceId, WORKSPACE_HEADER } from "./lib/workspace";

export function proxy(request: NextRequest) {
    const route = routeWorkspace(new URL(request.url), {
        root: "/portal",
        legacy: (query) => queryWorkspace(query, (id) => teacherWorkspaceId(id) ?? null),
        allow: (id) => id !== "platform",
    });
    if (route.kind === "invalid") return new NextResponse(null, { status: 404 });
    if (route.kind === "redirect") return NextResponse.redirect(route.url);
    const headers = new Headers(request.headers);
    headers.delete(WORKSPACE_HEADER);
    if (route.kind === "scoped") headers.set(WORKSPACE_HEADER, route.id);
    return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/portal/:path*", "/workspace/:path*"] };
