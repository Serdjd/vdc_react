import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Emits .next/standalone (server.js + traced node_modules) so the Docker runner
  // only needs the standalone output, public/ and .next/static.
  output: "standalone",
  // Photo uploads are up to 5 MiB, over the 1 MiB default body limit of Server Actions.
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: "/es/home",
        permanent: true,
      },
    ];
  },
  env: {
    BACKEND_URL: process.env.BACKEND_URL,
  },
};

export default nextConfig;
