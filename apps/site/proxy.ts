import { NextResponse, type NextRequest } from "next/server";
import { queryWorkspace, routeWorkspace } from "@zentrix/package-api_client/workspace-proxy";

export function proxy(request: NextRequest) {
    const route = routeWorkspace(new URL(request.url), { root: "/profile", legacy: queryWorkspace, allow: () => true });
    if (route.kind === "invalid") return new NextResponse(null, { status: 404 });
    if (route.kind === "redirect") return NextResponse.redirect(route.url);
    const headers = new Headers(request.headers);
    headers.delete("x-site-workspace");
    if (route.kind === "scoped") headers.set("x-site-workspace", route.id);
    return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/profile", "/workspace/:path*"] };
