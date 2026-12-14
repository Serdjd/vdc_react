import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Emits .next/standalone (server.js + traced node_modules) so the Docker runner
  // only needs the standalone output, public/ and .next/static.
  output: "standalone",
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
