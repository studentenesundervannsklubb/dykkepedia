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
  // Generated content is read with fs at runtime by API routes. The old wiki's
  // history (content/archive/) is read by the wiki pages and Siste endringer.
  outputFileTracingIncludes: {
    "/api/**": ["./content/*.json", "./content/archive/*.json"],
    // archive/: page histories and old versions (lib/history.ts), and the old pictures' dates and places for the photo timeline (lib/content/archive-files.ts).
    "/wiki/**": ["./content/*.json", "./content/archive/*.json"],
    "/siste-endringer": ["./content/*.json", "./content/archive/history.json"],
    "/bilder": ["./content/*.json", "./content/archive/*.json"],
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
