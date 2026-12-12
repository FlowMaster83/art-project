import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "static.tvmaze.com" }],
  },
  async rewrites() {
    return [
      {
        source: "/api/shows",
        destination: `http://localhost:${process.env.API_PORT ?? 4000}/api/shows`,
      },
      {
        source: "/api/shows/:id",
        destination: `http://localhost:${process.env.API_PORT ?? 4000}/api/shows/:id`,
      },
    ];
  },
};

export default nextConfig;
