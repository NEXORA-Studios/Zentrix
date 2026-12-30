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
    // The course library and billing remain account-wide; never present them as organization data.
    async redirects() {
        return ["courses/:path*", "settings"].map((section) => ({
            source: `/portal/${section}`,
            has: [{ type: "query" as const, key: "workspace" }],
            destination: "/portal",
            permanent: false,
        }));
    },
    experimental: {
        serverActions: {
            bodySizeLimit: serverActionsBodySizeLimit.roleApps,
        },
    },
};

export default nextConfig;
