import { NextResponse, type NextRequest } from "next/server";
import { workspaceIdFromSegment } from "@zentrix/package-api_client/workspace-path";
import { WORKSPACE_HEADER } from "./lib/workspace";

export function proxy(request: NextRequest) {
    const workspace = workspaceIdFromSegment(request.nextUrl.pathname.split("/")[2] ?? "");
    if (!workspace || workspace === "platform" || workspace === "console") {
        return new NextResponse(null, { status: 404 });
    }
    const headers = new Headers(request.headers);
    headers.delete(WORKSPACE_HEADER);
    headers.set(WORKSPACE_HEADER, workspace);
    return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/workspace/:path*"] };
