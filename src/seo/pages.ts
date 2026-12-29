import type { Storefront } from "@/lib/config"
import { brands, categories, collections, ENOUGH, inUse } from "@/lib/catalogue"
import { articlesAbout, articlesOf, articleTail, changedOn, topicLanguages, topicsOf, topicTail } from "@/lib/articles"
import { pageLanguages, pagesOf } from "@/lib/pages"
import { priceLists } from "@/lib/price-lists"
import { market } from "@/lib/medusa"
import { outside } from "@/media/address"
import type { Version } from "./addresses"
import type { Tail } from "./files"
import { listWords, priceListHidden } from "./lists"
import { isMainVersion } from "./words"

/**
 * The pages of a version that aren't products: home, the shop's own pages and articles, all products, all categories, and each category
 * and collection that has a product, and each brand with enough of them. Names come in one language, so only that version lists them.
 */
export async function listTails(shop: Storefront, v: Version): Promise<Tail[]> {
  const own = pagesOf(shop).filter((p) => pageLanguages(p).includes(v.lang) && !p.hidden).map((p) => `/pages/${p.name}`)
  const articles = articlesOf(shop).filter((a) => a.body[v.lang])
  const last = (list: typeof articles) => list.map(changedOn).sort().at(-1)!
  const topics = topicsOf(shop).filter((t) => topicLanguages(shop, t).includes(v.lang)).map((t) => ({ tail: topicTail(t), changed: last(articlesAbout(shop, t).filter((a) => !a.hidden && a.body[v.lang])) }))
  const written: Tail[] = [...own, ...(articles.length ? [{ tail: "/articles", changed: last(articles) }] : []), ...topics, ...articles.filter((a) => !a.hidden).map((a) => ({ tail: articleTail(a), changed: changedOn(a), image: outside(shop, a.picture?.src) }))]
  // Listed only in the languages the job is named in.
  written.push(...shop.jobs.filter((j) => j.title[v.lang]).map((j) => `/jobs/${j.name}`))
  const m = await market(shop, v.country)
  if (!m) return ["", ...written]
  const [used, tree, sets, made, prices] = await Promise.all([inUse(shop, m.region), categories(shop), collections(shop), brands(shop, m.region), priceLists(shop, m.region)])
  const kinds = tree.filter((c) => used.categories.has(c.id)), named = isMainVersion(shop, v.country, v.lang)
  const shown = (kind: "category" | "collection" | "brand") => (x: { handle: string }) => !listWords(shop, kind, x.handle, v.lang).hidden
  const brand = shown("brand"), at = encodeURIComponent
  return [
    "", ...written, "/products", ...(kinds.length ? ["/categories"] : []),
    ...(named ? kinds.filter(shown("category")).flatMap((c) => [`/categories/${at(c.handle)}`, ...(made.inCategory.get(c.id) ?? []).filter(brand).map((b) => `/categories/${at(c.handle)}/${b.handle}`)]) : []),
    ...(named ? sets.filter((c) => used.collections.has(c.id)).filter(shown("collection")).map((c) => `/collections/${at(c.handle)}`) : []),
    ...(made.brands.length ? ["/brands"] : []), ...(named ? made.brands.filter((b) => b.count >= ENOUGH).filter(brand).map((b) => `/brands/${b.handle}`) : []),
    ...(prices.size ? ["/prices"] : []), ...(named ? [...prices.values()].filter((l) => !priceListHidden(shop, l, v.lang)).map((l) => `/prices/${l.path}`) : []),
  ]
}
