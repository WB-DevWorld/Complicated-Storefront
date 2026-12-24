import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { type Asked, readAddress } from "@/media/address"
import { resized } from "@/media/resize"
import { OWN } from "@/settings/picture"

export async function GET(_: Request, { params }: { params: Promise<Asked & { storefront: string }> }) {
  const p = await params
  const shop = storefront(p.storefront)
  const asked = shop && readAddress(shop, p)
  if (!asked) notFound()
  try {
    const body = await resized(asked.source, asked.width)
    return new Response(new Uint8Array(body), { headers: { "content-type": "image/webp", "cache-control": "public, max-age=31536000, immutable" } })
  } catch (error) {
    const own = OWN.test(asked.source)
    console.error(JSON.stringify({ event: "picture_failed", storefront: shop.id, site: own ? "dashboard" : new URL(asked.source).host, reason: (error as Error).message }))
    if (own) return new Response(null, { status: 503, headers: { "cache-control": "no-store", "retry-after": "30" } })
    // The original may still load straight from its own site.
    return new Response(null, { status: 307, headers: { location: asked.source, "cache-control": "public, max-age=60" } })
  }
}
