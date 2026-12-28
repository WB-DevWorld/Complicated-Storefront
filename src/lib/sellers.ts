import type { Storefront } from "./config"
import type { PastOrder } from "./medusa"
import { type SellersAsk, type SellersOrder, sellersOrderSchema } from "@/settings/sellers"

/**
 * The sellers in a customer's own order, where other businesses sell in this shop too. The dashboard passes each
 * question on to the back end, which decides. Whoever calls this has read the order with the customer's own rights
 * in Medusa. The email on that order is only what the back end compares it with.
 */
const PATIENCE = 5_000, REST = 60_000
const settings = () => ({ url: process.env.SETTINGS_URL, key: process.env.SETTINGS_KEY })
/** Shops of which the dashboard said that nobody else sells there. Asked again after a minute. */
const alone = new Map<string, number>()
export class SellersRefused extends Error { constructor(readonly status: number) { super(`The dashboard answered ${status}`) } }
/** Each question without the shop and the email. */
type Bare<T> = T extends unknown ? Omit<T, "shop" | "email"> : never

async function call(shop: Storefront, o: Pick<PastOrder, "email">, ask: Bare<SellersAsk>): Promise<unknown> {
  const { url, key } = settings()
  const answer = await fetch(new URL("/sellers", url), { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE), headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ ...ask, shop: shop.id, email: o.email }) })
  if (!answer.ok) throw new SellersRefused(answer.status)
  return answer.json()
}
/** Null in a shop where only its own business sells, and for an order that has no parts yet. An error when nobody can say. */
export async function sellersIn(shop: Storefront, o: Pick<PastOrder, "id" | "email">): Promise<SellersOrder["parts"] | null> {
  if (shop.preview || !settings().url || !settings().key || Date.now() - (alone.get(shop.id) ?? 0) < REST) return null
  try { return sellersOrderSchema.parse(await call(shop, o, { do: "order", order: o.id })).parts.filter((p) => !p.seller.own) } catch (error) {
    if (!(error instanceof SellersRefused) || ![404, 409].includes(error.status)) throw error
    // 409: a shop of one business. 404: the dashboard has no sellers at all, or this order isn't known there yet.
    if (error.status === 409) alone.set(shop.id, Date.now())
    return null
  }
}
export const tellSeller = (shop: Storefront, o: Pick<PastOrder, "email">, ask: Exclude<Bare<SellersAsk>, { do: "order" }>) => call(shop, o, ask)

/** How many places a currency has after the point. */
export const placesOf = (currency: string) => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2
/** Money as people type it, in whole minor units. Null for what is no amount. */
export function minorOf(typed: string, currency: string): number | null { const n = Number(typed.trim().replace(",", ".")); return typed.trim() && Number.isFinite(n) && n >= 0 ? Math.round(n * 10 ** placesOf(currency)) : null }
