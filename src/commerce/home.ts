import { menuCategories, tree } from "@/components/catalogue/tree"
import { collections, listing } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { ratesFor } from "@/lib/rates"

/**
 * Everything a country's home page can show: what staff arranged is in `w.shop.content.home`, and
 * here is what the shop sells. A view decides which of it stands where, and how much of it.
 */
export async function homeFacts(w: ReturnType<typeof place>) {
  const { shop, country } = w
  const [m, rates, all, sets] = await Promise.all([market(shop, country), ratesFor(shop), menuCategories(shop),
    shop.content.home.some((p) => p.kind === "collection") ? collections(shop).catch(() => []) : []])
  return {
    w,
    /** Null where the shop has no prices for this country, and so no products. */
    region: m?.region ?? null,
    canPay: Boolean(m?.canPay),
    /** What a row of products needs to print its prices. */
    selling: m && { w, currency: m.region.currency_code, rates },
    /** Every category, and the first level with what is below it. */
    all, top: tree(all),
    /** The collections, only when staff put one on the page. */
    sets,
    /** What is in stock, newest first, with the makers that have most of it. */
    newest: async (limit: number) => m && listing(shop, m.region, { sort: "newest", filters: { inStock: true }, limit, offset: 0 }),
  }
}
export type HomeFacts = Awaited<ReturnType<typeof homeFacts>>
