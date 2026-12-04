import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Carpeta de build configurable: los E2E usan una propia (.next-e2e) para no
  // pisar la del dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Fotos de mascotas subidas desde el celular (se reducen en el cliente, pero dejamos margen).
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
};

export default nextConfig;
