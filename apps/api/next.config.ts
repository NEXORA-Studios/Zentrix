import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    transpilePackages: ["@zentrix/api-client"],
    // 纯 JSON API，不需要页面缓存；路由内一律 no-store。
    experimental: {
        serverActions: { bodySizeLimit: "12mb" },
    },
};

export default nextConfig;
