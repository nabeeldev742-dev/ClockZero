import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; img-src 'self' data: blob:; connect-src 'self' https:; font-src 'self' data:; frame-ancestors 'none'",
          },
        ],
      },
    ];
  },
  outputFileTracingIncludes: {
    "/api/**/*": [
      "./data/portfolio.json",
      "./data/fleet.json",
      "./data/sbom/**/*",
      "./data/snapshots/**/*",
      "./data/replays/**/*",
      "./lib/agents/**/prompt.md",
    ],
  },
  outputFileTracingExcludes: {
    "*": ["./data/code/**"],
  },
};

export default nextConfig;