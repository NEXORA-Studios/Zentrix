import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    transpilePackages: ["@zentrix/ui", "@zentrix/app-shell"],
    experimental: {
        serverActions: {
            bodySizeLimit: "3mb",
        },
    },
};

export default nextConfig;
