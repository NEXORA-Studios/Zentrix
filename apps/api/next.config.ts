import type { NextConfig } from "next";
import { allowedDevOrigins, serverActionsBodySizeLimit, transpilePackages } from "@zentrix/package-common/next-config";

// 纯 JSON API，不需要页面缓存；路由内一律 no-store。
const nextConfig: NextConfig = {
    allowedDevOrigins: [...allowedDevOrigins],
    transpilePackages: [...transpilePackages.api],
    experimental: {
        serverActions: {
            bodySizeLimit: serverActionsBodySizeLimit.api,
        },
    },
};

export default nextConfig;
