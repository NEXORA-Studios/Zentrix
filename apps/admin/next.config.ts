import type { NextConfig } from "next";
import { allowedDevOrigins, serverActionsBodySizeLimit, transpilePackages } from "@zentrix/package-common/next-config";

const nextConfig: NextConfig = {
    allowedDevOrigins: [...allowedDevOrigins],
    transpilePackages: [...transpilePackages.roleApps],
    experimental: {
        serverActions: {
            bodySizeLimit: serverActionsBodySizeLimit.roleApps,
        },
    },
};

export default nextConfig;
