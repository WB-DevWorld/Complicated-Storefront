import { createHash, timingSafeEqual } from "node:crypto"
import { live, paymentsClosed, storefronts } from "@/lib/config"

export const dynamic = "force-dynamic"
const hash = (x: string) => createHash("sha256").update(x).digest()

/** How each shop is, for whoever watches over them. It names every brand on this server, so it needs the dashboard's key, and without it nothing seems to be here. */
export function GET(request: Request) {
  const key = process.env.SETTINGS_KEY, headers = { "cache-control": "no-store", "x-robots-tag": "noindex" }
  // Hashed first, so not even the key's length can be learned.
  if (!key || !timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${key}`))) return new Response("Page not found", { status: 404, headers })
  // A draft is no shop that customers can miss.
  const shops = storefronts().filter((s) => !s.preview), refused = Object.entries(live.refused ?? {}).filter(([id]) => !id.endsWith("--draft"))
  const now = Date.now(), reasons = new Map(refused)
  const known = shops.map((s) => {
    const ok = live.medusaOk?.get(s.id), reason = reasons.get(s.id)
    return {
      id: s.id, hosts: s.hosts, origin: s.publicOrigin + s.publicPath, from: live.published?.has(s.id) ? "dashboard" : "file", closed: s.closed,
      pays: !s.closed && !paymentsClosed() && s.checkoutCountries.length > 0 && s.payments.length > 0,
      ...(reason ? { refused: reason } : {}), ...(ok ? { medusaOkSecondsAgo: Math.round((now - ok) / 1000) } : {}),
    }
  })
  // Only what the dashboard says. This server loads a shop when somebody opens it, so whether it can use the record isn't known yet.
  const here = new Set(shops.map((s) => s.id)), others = (live.each?.known() ?? []).filter((s) => !here.has(s.id) && !reasons.has(s.id)).map((s) => ({ id: s.id, hosts: s.hosts, origin: s.publicOrigin + s.publicPath, from: "dashboard", closed: s.closed ?? false, loaded: false }))
  // A new shop whose first record was refused is open nowhere. Nobody would notice if it were left out.
  const lost = refused.filter(([id]) => !shops.some((s) => s.id === id)).map(([id, reason]) => ({ id, hosts: [], origin: "", from: "dashboard", closed: false, pays: false, refused: reason }))
  return Response.json({ release: process.env.RELEASE ?? "unknown", settings: live.from, shops: [...known, ...others, ...lost] }, { headers })
}
