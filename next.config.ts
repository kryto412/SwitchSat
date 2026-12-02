import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  // Browsers and crawlers that ask for /favicon.ico directly get the current icon.
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/brand/icon" }];
  },
};

export default nextConfig;
