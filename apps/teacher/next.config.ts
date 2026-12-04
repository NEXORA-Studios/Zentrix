import type { NextConfig } from "next";
import { withTranslation } from "@zentrix/translation/plugin";

const nextConfig: NextConfig = {
    transpilePackages: ["@zentrix/ui", "@zentrix/translation"],
};

export default withTranslation(nextConfig);
