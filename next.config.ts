import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
];

const nextConfig: NextConfig = {
  // A second build can go elsewhere (NEXT_DIST_DIR=.next-check) without disturbing a running `next start`.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  images: {
    // Archive images are originals (up to ~29 MB); let Next resize them.
    localPatterns: [{ pathname: "/media/**" }],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  // Generated content is read with fs at runtime by API routes.
  outputFileTracingIncludes: {
    "/api/**": ["./content/*.json"],
    // archive/files.json: dates and places of the old wiki's pictures, for the photo timeline (lib/content/archive-files.ts).
    "/wiki/**": ["./content/*.json", "./content/archive/files.json"],
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
