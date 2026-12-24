import type { Storefront } from "@/lib/config"
import { categories, collections, inUse } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import type { Version } from "./addresses"
import { isMainVersion } from "./words"

/**
 * The pages of a version that aren't products: home, the shop's own pages, all products, all categories, and each category
 * and collection that has a product. Names come in one language, so only that version lists them.
 */
export async function listTails(shop: Storefront, v: Version): Promise<string[]> {
  const own = shop.content.pages.filter((p) => p.body[v.lang]).map((p) => `/pages/${p.name}`)
  const m = await market(shop, v.country)
  if (!m) return ["", ...own]
  const [used, tree, sets] = await Promise.all([inUse(shop, m.region), categories(shop), collections(shop)])
  const kinds = tree.filter((c) => used.categories.has(c.id)), named = isMainVersion(shop, v.country, v.lang)
  return [
    "", ...own, "/products", ...(kinds.length ? ["/categories"] : []),
    ...(named ? kinds.map((c) => `/categories/${encodeURIComponent(c.handle)}`) : []),
    ...(named ? sets.filter((c) => used.collections.has(c.id)).map((c) => `/collections/${encodeURIComponent(c.handle)}`) : []),
  ]
}
