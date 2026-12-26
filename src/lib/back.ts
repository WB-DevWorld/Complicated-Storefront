import { offered, sellable } from "@/components/catalogue/offer"
import { productWords } from "@/seo/words"
import type { Sought } from "@/settings/support"
import { fill } from "@/text/seo"
import { listing, numbersOf, productsById } from "./catalogue"
import { publicBase, type Storefront } from "./config"
import { market, type Product, type Region, type Variant } from "./medusa"
import { text } from "./text"

/**
 * Whether what customers wait for can be bought again. Medusa is asked, for the country each of them
 * asked from, with the same question a list asks before it says "In stock". Nothing about a customer comes here.
 */
export type Back = { want: number; shop: string; country: string; words: { en: string; fr: string } }
const AT_ONCE = 50

/** `code`: staff wrote down the number that ERPNext gave a product which wasn't in the shop when somebody asked for it. */
async function byNumber(shop: Storefront, region: Region, code: string): Promise<{ p: Product; v: Variant } | null> {
  const { products } = await listing(shop, region, { q: code, limit: 10, offset: 0 }), is = (x: string | null | undefined) => x?.toLowerCase() === code.toLowerCase()
  for (const p of products) { const v = p.variants.find((x) => numbersOf(x).some(is)) ?? (is(p.external_id) ? p.variants[0] : undefined); if (v) return { p, v } }
  return null
}
/** Those of one shop and one country that are here again. Whatever Medusa doesn't answer now is asked again next time. */
export async function backIn(shop: Storefront, country: string, list: Sought[]): Promise<Back[]> {
  const m = await market(shop, country)
  if (!m) return []
  const { region, canPay } = m, ids = [...new Set(list.flatMap((a) => (a.product && a.variant ? [a.product] : [])))], known = new Map<string, Product>()
  for (let i = 0; i < ids.length; i += AT_ONCE) for (const p of await productsById(shop, region, ids.slice(i, i + AT_ONCE))) known.set(p.id, p)
  const found: Back[] = []
  for (const a of list) {
    const p = a.product ? known.get(a.product) : undefined, v = p?.variants.find((x) => x.id === a.variant)
    // Medusa gives a kind a new number when it is made again. Its code stays, so that finds it.
    const now = p && v ? { p, v } : a.code ? await byNumber(shop, region, a.code) : null
    if (!now || !(canPay ? offered(shop, country, region.currency_code, now.p) : sellable(shop, region.currency_code, now.p)).some((x) => x.id === now.v.id)) continue
    const say = (lang: "en" | "fr") => {
      const title = productWords(now.p, country, lang).title
      return fill(text(lang, shop.brand.words)[a.missing === "back" ? "wantBackMail" : "wantHereMail"], { product: now.p.variants.length > 1 ? `${title}, ${now.v.title}` : title, link: `${publicBase(shop)}/${country}/${lang}/products/${encodeURIComponent(now.p.handle)}?v=${encodeURIComponent(now.v.id)}` })
    }
    found.push({ want: a.want, shop: a.shop, country, words: { en: say("en"), fr: say("fr") } })
  }
  return found
}
