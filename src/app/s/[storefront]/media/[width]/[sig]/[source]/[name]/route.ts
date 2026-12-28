import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { type Asked, readAddress } from "@/media/address"
import { Gone } from "@/media/gone"
import { resized } from "@/media/resize"
import { KEPT } from "@/settings/picture"

/**
 * Browsers and the CDN ask again after a day, and may show their copy once more while they do. So a
 * picture that was taken down is gone from them within two days, without anybody emptying anything.
 */
const KEEP = "public, max-age=86400, stale-while-revalidate=86400"
const OURS = /"[\w-]{22}"/

export async function GET(request: Request, { params }: { params: Promise<Asked & { storefront: string }> }) {
  const p = await params
  const shop = storefront(p.storefront)
  const asked = shop && readAddress(shop, p)
  if (!asked) notFound()
  // Cloudflare marks a tag as weak when it packs an answer; ours is inside all the same.
  const held = OURS.exec(request.headers.get("if-none-match") ?? "")?.[0]
  try {
    const { body, tag } = await resized(asked.source, asked.width, held)
    const headers = { "cache-control": KEEP, etag: tag }
    return !body || tag === held ? new Response(null, { status: 304, headers }) : new Response(new Uint8Array(body), { headers: { ...headers, "content-type": "image/webp" } })
  } catch (error) {
    const own = KEPT.test(asked.source)
    console.error(JSON.stringify({ event: "picture_failed", storefront: shop.id, site: own ? "dashboard" : new URL(asked.source).host, reason: (error as Error).message }))
    if (error instanceof Gone) return new Response(null, { status: 404, headers: { "cache-control": "public, max-age=300" } })
    if (own) return new Response(null, { status: 503, headers: { "cache-control": "no-store", "retry-after": "30" } })
    // The picture's site is away. Whoever holds a copy keeps it a little longer.
    if (held) return new Response(null, { status: 304, headers: { "cache-control": "public, max-age=3600", etag: held } })
    // The original may still load straight from its own site.
    return new Response(null, { status: 307, headers: { location: asked.source, "cache-control": "public, max-age=60" } })
  }
}
