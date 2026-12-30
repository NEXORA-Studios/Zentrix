import type { NextConfig } from "next";
import { allowedDevOrigins, serverActionsBodySizeLimit, transpilePackages } from "@zentrix/package-common/next-config";

const nextConfig: NextConfig = {
    // Proxy validates the workspace and sets its request header before this internal rewrite.
    rewrites: () => ({
        beforeFiles: [{ source: "/workspace/:workspace/portal/:path*", destination: "/portal/:path*" }],
        afterFiles: [],
        fallback: [],
    }),
    allowedDevOrigins: [...allowedDevOrigins],
    transpilePackages: [...transpilePackages.roleApps],
    experimental: {
        serverActions: {
            bodySizeLimit: serverActionsBodySizeLimit.roleApps,
        },
    },
};

export default nextConfig;
