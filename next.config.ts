import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

// Files in /public never change name when their content changes, so keep them modest;
// photos and logos are safe to cache for a month and revalidate in the background after that.
const staticCache = "public, max-age=2592000, stale-while-revalidate=86400";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  reactStrictMode: true,
  async redirects() {
    return [{ source: "/explore", destination: "/", permanent: false }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/(deca|home|logos)/:path*", headers: [{ key: "Cache-Control", value: staticCache }] },
      { source: "/(about-brijesh.jpg|resume-page.webp|Brijesh_Murugesan_Resume.pdf)", headers: [{ key: "Cache-Control", value: staticCache }] },
    ];
  },
};

export default nextConfig;
