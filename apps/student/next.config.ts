import type { NextConfig } from "next";
import { withTranslation } from "@zentrix/translation/plugin";

const nextConfig: NextConfig = {
    transpilePackages: ["@zentrix/ui", "@zentrix/app-shell", "@zentrix/translation"],
    experimental: {
        serverActions: {
            bodySizeLimit: "11mb",
        },
    },
};

export default withTranslation(nextConfig);
