import type { NextConfig } from "next";
import path from "node:path";

const config: NextConfig = {
  // Shared logic lives in packages/core and the backend in ../../convex (see README).
  transpilePackages: ["@finder/core"],
  turbopack: { root: path.join(__dirname, "../..") },
  outputFileTracingRoot: path.join(__dirname, "../.."),
  outputFileTracingIncludes: { "/api/**": ["./data/**"] },
  // `STANDALONE=1 npm run build:web` makes a self-contained copy for cPanel's Setup Node.js App.
  output: process.env.STANDALONE ? "standalone" : undefined,
  poweredByHeader: false,
  headers: async () => [{
    source: "/(.*)",
    headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "same-origin" },
    ],
  }],
};
export default config;
