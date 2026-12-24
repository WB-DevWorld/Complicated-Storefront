import type { ListFacts } from "@/lib/catalogue"
import type { Language, Storefront } from "@/lib/config"
import { money } from "@/lib/money"
import type { PriceList } from "@/lib/price-lists"
import type { ListKind } from "@/settings/seo"
import { fill, seoText } from "@/text/seo"

export type ListWords = { title?: string; description?: string; intro?: string; hidden: boolean }
/** What staff wrote about a list in this language, from the shop's record (`seo.lists`). */
export function listWords(shop: Storefront, kind: ListKind, handle: string, lang: Language): ListWords {
  const own = shop.seo.lists.find((l) => l.kind === kind && l.handle === handle)
  return { title: own?.title[lang], description: own?.description[lang], intro: own?.intro[lang], hidden: own?.hidden ?? false }
}

/** A price list goes out of search with the category or the brand it is about. */
export const priceListHidden = (shop: Storefront, l: PriceList, lang: Language) =>
  Boolean((l.category && listWords(shop, "category", l.category.handle, lang).hidden) || (l.brand && listWords(shop, "brand", l.brand.handle, lang).hidden))

/** So many brands are named. */
const NAMED = 4
/** One or two plain sentences about a list, from today's products. The page shows them and its description repeats them. */
export function factsText(f: ListFacts, currency: string, lang: Language): string | null {
  if (f.count < 2) return null
  const t = seoText(lang), values = { count: String(f.count), stock: String(f.inStock), brands: f.brands.slice(0, NAMED).join(", "), from: f.price ? money(f.price.min, currency, lang) : "", to: f.price?.max === undefined ? "" : money(f.price.max, currency, lang) }
  return [f.price && (f.price.max === undefined ? t.listFrom : f.price.min < f.price.max ? t.listPriced : t.listOnePrice), f.price && f.inStock > 0 && t.listStock, f.brands.length > 1 && t.listBrands]
    .filter((x): x is string => Boolean(x)).map((x) => fill(x, values)).join(" ") || null
}
