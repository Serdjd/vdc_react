import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
    reactCompiler: true,
    async redirects() {
      return [
          {
              source: "/",
              destination: "/es/home",
              permanent: true
          }
      ]
    },
    env: {
        BACKEND_URL: process.env.BACKEND_URL
    }
};

export default nextConfig;
