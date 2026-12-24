import { live, paymentsClosed, storefronts } from "@/lib/config"

export const dynamic = "force-dynamic"
export function GET() {
  try {
    // Without it, a shop under a path of another website shows with no styles and no scripts.
    if (!process.env.BUILT_ASSET_ORIGIN && storefronts().some((s) => s.publicPath)) return Response.json({ ok: false, reason: "built without ASSET_ORIGIN" }, { status: 503 })
    return Response.json({ ok: true, storefronts: storefronts().length, settings: live.from, release: process.env.RELEASE ?? "unknown", ...(paymentsClosed() ? { payments: "closed" } : {}) })
  } catch {
    return Response.json({ ok: false }, { status: 503 })
  }
}
