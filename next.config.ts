import type { NextConfig } from "next";

/**
 * GitHub Pages serves static files only, so `npm run build:pages` sets
 * ORBITO_STATIC_EXPORT=1 and NEXT_PUBLIC_BASE_PATH (e.g. "/Orbito") before
 * building. Regular `next dev` / `next build` stay server-rendered so the
 * existing dev server and e2e tests keep working.
 */
const isStaticExport = process.env.ORBITO_STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  ...(isStaticExport
    ? {
        output: "export",
        trailingSlash: true,
        basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "",
      }
    : {}),
};

export default nextConfig;
