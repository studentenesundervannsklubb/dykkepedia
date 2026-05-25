import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.0.9"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "dykkepedia.com", pathname: "/mediawiki/**" },
    ],
  },
};

export default nextConfig;
