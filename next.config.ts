import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Post photos: up to 12 images of 4 MB each in one form (see lib/media.ts and lib/plans.ts).
  experimental: { serverActions: { bodySizeLimit: "52mb" } },
  // Uploaded images are served as stored from /media (R2 on Cloudflare).
  images: { unoptimized: true },
  // Print on Demand was briefly at /publish and /workspace/books.
  async redirects() {
    return [
      { source: "/publish", destination: "/print-on-demand", permanent: true },
      { source: "/workspace/books", destination: "/workspace/print-on-demand", permanent: true },
      { source: "/workspace/books/:path*", destination: "/workspace/print-on-demand/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
