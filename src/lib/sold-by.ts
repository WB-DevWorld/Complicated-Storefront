import { NoAnswer, type Order, productFacts, Refused } from "./medusa"
import type { Storefront } from "./config"
import { sellerFor, sellerOn } from "./seller"

/** Who sold what is on an order. Medusa doesn't write the seller on every line yet; for those it is the product's. */
export async function soldBy(s: Storefront, o: Pick<Order, "items" | "currency_code">): Promise<string[]> {
  const unnamed = [...new Set(o.items.filter((i) => !sellerOn(i)).map((i) => i.product_id))]
  // An order is shown without its seller's name rather than not at all.
  const products = await productFacts(s, unnamed).catch((error) => { if (!(error instanceof NoAnswer || error instanceof Refused)) throw error; return [] })
  return [...new Set(o.items.flatMap((i) => {
    const p = products.find((x) => x.id === i.product_id)
    return sellerOn(i) ?? (p && sellerFor(s, o.currency_code, p, p.variants.find((v) => v.id === i.variant_id)).name) ?? []
  }))]
}
