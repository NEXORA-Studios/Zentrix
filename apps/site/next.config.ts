import type { NextConfig } from "next";
import { allowedDevOrigins, transpilePackages } from "@zentrix/common/next-config";
import { withTranslation } from "@zentrix/translation/plugin";

const nextConfig: NextConfig = {
    allowedDevOrigins: [...allowedDevOrigins],
    transpilePackages: [...transpilePackages.site],
};

export default withTranslation(nextConfig);
