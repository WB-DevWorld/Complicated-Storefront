import { isAvailable, type Product, type Variant } from "@/lib/medusa"

const MOST = 100_000
/** The kinds of a product somebody can order now. The card, the quick view and the product page all ask here. */
export const offered = (p: Product): Variant[] => p.variants.filter((v) => v.calculated_price && isAvailable(v))
/** The most pieces one form asks for. Medusa decides again when they go into the basket. */
export const mostOf = (v: Variant) => Math.min(MOST, v.manage_inventory && !v.allow_backorder ? v.inventory_quantity ?? 0 : MOST)
