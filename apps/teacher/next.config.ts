import type { NextConfig } from "next";
import { withTranslation } from "@zentrix/translation/plugin";

const nextConfig: NextConfig = {
    transpilePackages: ["@zentrix/api-client", "@zentrix/translation"],
    experimental: {
        serverActions: {
            bodySizeLimit: "3mb",
        },
    },
};

export default withTranslation(nextConfig);
