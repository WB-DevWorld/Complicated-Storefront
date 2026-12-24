import { notFound } from "next/navigation"
import { brands, categories, collections } from "@/lib/catalogue"
import { storefront } from "@/lib/config"
import { NoAnswer, regions } from "@/lib/medusa"

/** The names of a shop's lists, for the dashboard to offer in its forms. Only on the preview address, so it is no second public catalogue. */
export async function GET(_: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop?.preview) notFound()
  const plain = (list: { handle: string; name?: string; title?: string }[]) => list.map((x) => ({ handle: x.handle, name: x.name ?? x.title ?? x.handle }))
  try {
    const [region] = await regions(shop)
    const [inUse, sets, makers] = await Promise.all([categories(shop), collections(shop), region ? brands(shop, region) : null])
    return Response.json({ category: plain(inUse), collection: plain(sets), brand: plain(makers?.brands ?? []) }, { headers: { "cache-control": "no-store" } })
  } catch (error) {
    if (error instanceof NoAnswer) return new Response(null, { status: 503, headers: { "cache-control": "no-store" } })
    throw error
  }
}
