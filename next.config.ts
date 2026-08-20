import type { NextConfig } from "next";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: process.env.GITHUB_PAGES === "true" ? "export" : undefined,
  basePath,
  assetPrefix: basePath || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  typescript: {
    // Next is only used to emit the static Pages artifact; Vinext remains the
    // development and integration build used by this project.
    ignoreBuildErrors: process.env.GITHUB_PAGES === "true",
  },
};

export default nextConfig;
