import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/explore", destination: "/", permanent: false }];
  },
};

export default nextConfig;
