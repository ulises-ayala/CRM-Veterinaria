import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Carpeta de build configurable: los E2E usan una propia (.next-e2e) para no
  // pisar la del dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
