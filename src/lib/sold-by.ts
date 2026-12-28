import { NoAnswer, type Order, productFacts, Refused } from "./medusa"
import type { Storefront } from "./config"
import { sellerOf, sellerOn } from "./seller"

/** Who sells each line of a basket or an order, by the line's id. Medusa doesn't write the seller on every line yet; for those it is the product's. */
export async function soldEach(s: Storefront, o: Pick<Order, "items" | "currency_code">): Promise<Map<string, string>> {
  const unnamed = [...new Set(o.items.filter((i) => !sellerOn(i)).map((i) => i.product_id))]
  // An order is shown without its seller's name rather than not at all.
  const products = await productFacts(s, unnamed).catch((error) => { if (!(error instanceof NoAnswer || error instanceof Refused)) throw error; return [] })
  return new Map(o.items.flatMap((i) => {
    const p = products.find((x) => x.id === i.product_id)
    const name = sellerOn(i) ?? (p && sellerOf(s, o.currency_code, p, p.variants.find((v) => v.id === i.variant_id)))
    return name ? [[i.id, name] as const] : []
  }))
}
/** The same without the lines: everybody who sold something on it. */
export const soldBy = async (s: Storefront, o: Pick<Order, "items" | "currency_code">) => [...new Set((await soldEach(s, o)).values())]
