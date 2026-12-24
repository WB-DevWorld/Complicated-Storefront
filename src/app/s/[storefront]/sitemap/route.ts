import { notFound } from "next/navigation"
import { publicBase, storefront } from "@/lib/config"
import { languagesFor } from "@/lib/countries"
import { handles } from "@/lib/medusa"

const PAGE = 200, MOST = 50_000
/** Lists only the countries the shop wants in search. The others work but are not offered to it. */
export async function GET(_: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  const found: { handle: string; updated_at: string }[] = []
  for (let offset = 0; ; offset += PAGE) {
    const { products, count } = await handles(shop, PAGE, offset)
    found.push(...products)
    if (!products.length || found.length >= count) break
  }
  const bases = shop.seo.indexedCountries.flatMap((c) => languagesFor(shop, c).map((l) => `${publicBase(shop)}/${c}/${l}`))
  const rows = bases.flatMap((base) => [
    `<url><loc>${base}</loc></url>`,
    ...found.map((p) => `<url><loc>${base}/products/${encodeURIComponent(p.handle)}</loc><lastmod>${p.updated_at}</lastmod></url>`),
  ])
  if (rows.length > MOST) console.error(JSON.stringify({ event: "sitemap_too_long", storefront: shop.id, rows: rows.length }))
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${rows.slice(0, MOST).join("")}</urlset>`, { headers: { "content-type": "application/xml" } })
}
