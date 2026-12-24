import type { NextConfig } from "next"

// A shop can live under a path of somebody else's website (example.com/shop), where /_next
// belongs to that website. ASSET_ORIGIN is the app's own address, from which every shop loads its
// scripts and styles. It is one address for the whole platform, never a brand's.
const assetOrigin = process.env.ASSET_ORIGIN

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  assetPrefix: assetOrigin || undefined,
  // Kept in the build, so the running app can tell when it was built without it (healthz).
  env: { BUILT_ASSET_ORIGIN: assetOrigin ?? "" },
  // Titles, canonicals and language links go in the head for every reader, not only the crawlers Next.js knows.
  htmlLimitedBots: /.*/,
  headers: async () => [
    { source: "/_next/static/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
      ],
    },
  ],
}

export default config
