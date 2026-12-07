import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  // Browsers and crawlers that ask for /favicon.ico directly get the current icon.
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/brand/icon" }];
  },
  // Basic security headers on every response (other sites can't frame the app,
  // browsers don't guess file types, full URLs aren't leaked to other sites).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
