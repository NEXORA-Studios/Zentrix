import { API_VERSION } from "@zentrix/package-api_client/types";
import { isConfigured } from "@/src/env";

export const dynamic = "force-dynamic";

export function GET() {
    return Response.json(
        {
            service: "zentrix-api",
            version: API_VERSION,
            configured: isConfigured(),
            docs: "docs/dev/system-api/api-surface.md",
        },
        { headers: { "cache-control": "no-store" } }
    );
}
