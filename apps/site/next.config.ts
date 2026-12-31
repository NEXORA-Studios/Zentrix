import type { NextConfig } from "next";
import { allowedDevOrigins, serverActionsBodySizeLimit, transpilePackages } from "@zentrix/package-common/next-config";

const nextConfig: NextConfig = {
    // Proxy validates the workspace and sets its request header before this internal rewrite.
    rewrites: () => ({
        beforeFiles: [{ source: "/workspace/:workspace/:page(profile)", destination: "/:page" }],
        afterFiles: [],
        fallback: [],
    }),
    allowedDevOrigins: [...allowedDevOrigins],
    transpilePackages: [...transpilePackages.roleApps],
    experimental: {
        serverActions: {
            // 个人中心头像上传最大 2 MB，与 apps/api 的头像校验保持一致。
            bodySizeLimit: serverActionsBodySizeLimit.roleApps,
        },
    },
};

export default nextConfig;
