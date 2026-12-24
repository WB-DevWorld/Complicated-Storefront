import type { Storefront } from "@/lib/config"
import { isAvailable, type Product, type Variant } from "@/lib/medusa"
import { sellerFor, sendTo } from "@/lib/seller"

export { sale } from "@/lib/medusa"

const MOST = 100_000
/** The kinds of a product with a price, stock and a seller in this shop. */
export const sellable = (s: Storefront, currency: string, p: Product): Variant[] => p.variants.filter((v) => v.calculated_price && isAvailable(v) && sellerFor(s, currency, p, v).sold)
/** Whether a list may say "In stock": the same question the product page asks of one kind. */
export const inStock = (s: Storefront, currency: string, p: Product) => p.variants.some((v) => isAvailable(v) && sellerFor(s, currency, p, v).sold)
/** Those that may also be sent to this country. Where the country can pay, these are what a list offers. */
export const offered = (s: Storefront, country: string, currency: string, p: Product): Variant[] => (sendTo(s, country, p) === "yes" ? sellable(s, currency, p) : [])
/** The most pieces one form asks for. Medusa decides again when they go into the basket. */
export const mostOf = (v: Variant) => Math.min(MOST, v.manage_inventory && !v.allow_backorder ? v.inventory_quantity ?? 0 : MOST)
