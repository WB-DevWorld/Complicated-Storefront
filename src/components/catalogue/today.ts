import { ownPrices } from "@/auth/trade"
import { productsById } from "@/lib/catalogue"
import { type Product, productsOf, type Region, type Variant } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { productWords } from "@/seo/words"
import { mostOf, offered } from "./offer"

type Goods = { variant_id: string; /** Left out, Medusa is asked. */ product_id?: string; quantity: number; name?: string }
export type Today = { can: { p: Product; v: Variant; quantity: number }[]; /** What can't be ordered now. No name when the shop doesn't know it any more. */ not: { name: string | null }[] }

/** A list of goods from another day or another person, as it can be ordered here now, at the shopper's own prices. */
export async function today({ shop, country, lang }: Pick<ReturnType<typeof place>, "shop" | "country" | "lang">, region: Region, list: Goods[]): Promise<Today> {
  const unknown = list.filter((g) => !g.product_id && g.variant_id).map((g) => g.variant_id), of = unknown.length ? await productsOf(shop, unknown) : new Map<string, string>()
  const ids = [...new Set(list.flatMap((g) => g.product_id ?? of.get(g.variant_id) ?? []))]
  const products = new Map((await ownPrices(shop, region, await productsById(shop, region, ids))).map((p) => [p.id, p]))
  const found: Today = { can: [], not: [] }
  for (const g of list) {
    const p = products.get(g.product_id ?? of.get(g.variant_id) ?? ""), v = p?.variants.find((x) => x.id === g.variant_id)
    const now = p && offered(shop, country, region.currency_code, p).find((x) => x.id === g.variant_id)
    if (p && now && mostOf(now) > 0) found.can.push({ p, v: now, quantity: g.quantity })
    else found.not.push({ name: g.name ?? (p && v ? [productWords(p, country, lang).title, ...(p.variants.length > 1 ? [v.title] : [])].join(", ") : null) })
  }
  return found
}
