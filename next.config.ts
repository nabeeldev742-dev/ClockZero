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
  // Everything the agents and engine read from disk at runtime must ship with the API functions.
  // data/code is REQUIRED: the Investigator's code tools read it (excluding it breaks live runs on Vercel only).
  outputFileTracingIncludes: {
    "/api/**/*": [
      "./data/portfolio.json",
      "./data/fleet.json",
      "./data/sbom/**/*",
      "./data/code/**/*",
      "./data/advisories/**/*",
      "./data/incidents/**/*",
      "./data/snapshots/**/*",
      "./data/replays/**/*",
      "./lib/agents/**/*.md",
    ],
  },
};

export default nextConfig;