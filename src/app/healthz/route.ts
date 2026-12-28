import { live, paymentsClosed, storefronts } from "@/lib/config"

export const dynamic = "force-dynamic"
export function GET() {
  try {
    // While shops are loaded one at a time: every public shop, and beside it how many are in memory.
    const known = live.each?.known() ?? [], all = new Set([...storefronts(), ...known].filter((s) => !live.each || !s.id.endsWith("--draft")).map((s) => s.id))
    // Without it, a shop under a path of another website shows with no styles and no scripts.
    if (!process.env.BUILT_ASSET_ORIGIN && [...storefronts(), ...known].some((s) => s.publicPath)) return Response.json({ ok: false, reason: "built without ASSET_ORIGIN" }, { status: 503 })
    return Response.json({ ok: true, storefronts: live.each ? all.size : storefronts().length, ...(live.each ? { loaded: storefronts().length } : {}), settings: live.from, release: process.env.RELEASE ?? "unknown", ...(paymentsClosed() ? { payments: "closed" } : {}) })
  } catch {
    return Response.json({ ok: false }, { status: 503 })
  }
}
