import type { NextConfig } from "next";
import { allowedDevOrigins, serverActionsBodySizeLimit, transpilePackages } from "@zentrix/common/next-config";
import { withTranslation } from "@zentrix/translation/plugin";

const nextConfig: NextConfig = {
    allowedDevOrigins: [...allowedDevOrigins],
    transpilePackages: [...transpilePackages.roleApps],
    experimental: {
        serverActions: {
            bodySizeLimit: serverActionsBodySizeLimit.roleApps,
        },
    },
};

export default withTranslation(nextConfig);
