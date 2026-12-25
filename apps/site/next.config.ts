import type { NextConfig } from "next";
import { allowedDevOrigins } from "@zentrix/package-common/next-config";

const nextConfig: NextConfig = {
    allowedDevOrigins: [...allowedDevOrigins],
};

export default nextConfig;
