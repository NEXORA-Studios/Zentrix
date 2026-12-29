import type { NextConfig } from "next";
import { allowedDevOrigins } from "@zentrix/package-common/next-config";

const nextConfig: NextConfig = {
    // Proxy validates the workspace and sets its request header before this internal rewrite.
    rewrites: () => ({
        beforeFiles: [{ source: "/workspace/:workspace/:page(profile)", destination: "/:page" }],
        afterFiles: [],
        fallback: [],
    }),
    allowedDevOrigins: [...allowedDevOrigins],
};

export default nextConfig;
