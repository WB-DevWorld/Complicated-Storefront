import { notFound } from "next/navigation"
import { brands, categories, collections, listing } from "@/lib/catalogue"
import { storefront } from "@/lib/config"
import { NoAnswer, regions } from "@/lib/medusa"
import { plain as plainText } from "@/seo/words"

/** The names of a shop's lists, or with ?products= the products a word finds, for the dashboard to offer in its forms. Only on the preview address, so it is no second public catalogue. */
export async function GET(request: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop?.preview) notFound()
  const plain = (list: { handle: string; name?: string; title?: string }[]) => list.map((x) => ({ handle: x.handle, name: x.name ?? x.title ?? x.handle }))
  try {
    const [region] = await regions(shop), q = new URL(request.url).searchParams.get("products")?.trim().slice(0, 100)
    if (q) return Response.json({ products: region ? plain((await listing(shop, region, { q, sort: "relevance", limit: 20, offset: 0 })).products.map((p) => ({ handle: p.handle, title: plainText(p.title) }))) : [] }, { headers: { "cache-control": "no-store" } })
    const [inUse, sets, makers] = await Promise.all([categories(shop), collections(shop), region ? brands(shop, region) : null])
    return Response.json({ category: inUse.map((c) => ({ handle: c.handle, name: c.name, /** Below another one. */ under: Boolean(c.parent_category_id) })), collection: plain(sets), brand: plain(makers?.brands ?? []) }, { headers: { "cache-control": "no-store" } })
  } catch (error) {
    if (error instanceof NoAnswer) return new Response(null, { status: 503, headers: { "cache-control": "no-store" } })
    throw error
  }
}
