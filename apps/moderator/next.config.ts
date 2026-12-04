import type { NextConfig } from "next";
import { withTranslation } from "@zentrix/translation/plugin";

const nextConfig: NextConfig = {
    transpilePackages: ["@zentrix/ui", "@zentrix/app-shell", "@zentrix/translation"],
    experimental: {
        serverActions: {
            bodySizeLimit: "3mb",
        },
    },
};

export default withTranslation(nextConfig);
