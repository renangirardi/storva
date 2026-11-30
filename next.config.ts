import type { NextConfig } from "next";
import packageJson from "./package.json";

// connect-src 'self' is the mechanical guard for acceptance criterion 8 (no
// request to any other origin). script-src is deliberately left open: a strict
// script-src needs per-request nonces, which forces dynamic rendering and
// breaks offline prerendering (docs/architecture.md, section 2.1).
const CONTENT_SECURITY_POLICY = [
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Shown on /settings so the running build is identifiable after an update.
  // VERCEL_GIT_COMMIT_SHA is a Vercel system variable set during the build;
  // it is not a secret, and is empty for local builds.
  env: {
    NEXT_PUBLIC_APP_VERSION: packageJson.version,
    NEXT_PUBLIC_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA ?? "",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Without this the browser may serve a stale sw.js from HTTP cache and
        // never see a new deploy.
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
