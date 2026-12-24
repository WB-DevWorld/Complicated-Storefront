import type { Storefront } from "@/lib/config"
import { brands, categories, collections, ENOUGH, inUse } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import type { Version } from "./addresses"
import { listWords } from "./lists"
import { isMainVersion } from "./words"

/**
 * The pages of a version that aren't products: home, the shop's own pages, all products, all categories, and each category
 * and collection that has a product, and each brand with enough of them. Names come in one language, so only that version lists them.
 */
export async function listTails(shop: Storefront, v: Version): Promise<string[]> {
  const own = shop.content.pages.filter((p) => p.body[v.lang] && !p.hidden).map((p) => `/pages/${p.name}`)
  const m = await market(shop, v.country)
  if (!m) return ["", ...own]
  const [used, tree, sets, made] = await Promise.all([inUse(shop, m.region), categories(shop), collections(shop), brands(shop, m.region)])
  const kinds = tree.filter((c) => used.categories.has(c.id)), named = isMainVersion(shop, v.country, v.lang)
  const shown = (kind: "category" | "collection" | "brand") => (x: { handle: string }) => !listWords(shop, kind, x.handle, v.lang).hidden
  const brand = shown("brand"), at = encodeURIComponent
  return [
    "", ...own, "/products", ...(kinds.length ? ["/categories"] : []),
    ...(named ? kinds.filter(shown("category")).flatMap((c) => [`/categories/${at(c.handle)}`, ...(made.inCategory.get(c.id) ?? []).filter(brand).map((b) => `/categories/${at(c.handle)}/${b.handle}`)]) : []),
    ...(named ? sets.filter((c) => used.collections.has(c.id)).filter(shown("collection")).map((c) => `/collections/${at(c.handle)}`) : []),
    ...(made.brands.length ? ["/brands"] : []), ...(named ? made.brands.filter((b) => b.count >= ENOUGH).filter(brand).map((b) => `/brands/${b.handle}`) : []),
  ]
}
