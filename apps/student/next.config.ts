import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
    transpilePackages: ["@zentrix/ui", "@zentrix/app-shell"],
    experimental: {
        serverActions: {
            bodySizeLimit: "11mb",
        },
    },
};

export default withNextIntl(nextConfig);
