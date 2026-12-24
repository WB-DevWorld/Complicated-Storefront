import { withPayload } from "@payloadcms/next/withPayload"
import type { NextConfig } from "next"

// The dashboard reads the shop's own rules from ../src, so the whole repository is its root.
const root = new URL("..", import.meta.url).pathname.replace(/\/$/, "")
const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  turbopack: { root },
  outputFileTracingRoot: root,
  headers: async () => [{
    source: "/:path*",
    headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "same-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'none'" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ],
  }],
}
export default withPayload(config)
