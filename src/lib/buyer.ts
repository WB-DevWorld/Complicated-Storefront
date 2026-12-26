import type { Storefront } from "./config"

/**
 * The business an order is for, so that its name and tax number stand on the invoice. The customer
 * types them; nobody has checked them, and they give no price and no right. They travel as
 * `metadata.cetech_buyer` on the basket and so on the order, where the Commerce Bridge reads them
 * (their issue 92, T12). ERPNext makes the invoice.
 */
export type Buyer = { business_name: string; tin: string }
const FIELD = "cetech_buyer"
const said = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 200) : "")

export function buyerOf(of: { metadata?: Record<string, unknown> | null }): Buyer | undefined {
  const b = of.metadata?.[FIELD]
  if (!b || typeof b !== "object") return undefined
  const { business_name, tin } = b as Record<string, unknown>
  return said(business_name) ? { business_name: said(business_name), tin: said(tin) } : undefined
}
/** What a basket keeps. Medusa takes a field away when it is an empty text, so somebody can also take the business back out. */
export const buyerNote = (shop: Pick<Storefront, "buyerDetails">, buyer: Buyer | undefined) => (shop.buyerDetails ? { [FIELD]: buyer ?? "" } : {})
