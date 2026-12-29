import { dispatchWorkspace } from "@/src/router";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ workspace: string; path: string[] }> };

async function handle(request: Request, context: Context): Promise<Response> {
    const { workspace, path } = await context.params;
    return dispatchWorkspace(request, workspace, path);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
