import type { Storefront } from "@/lib/config"
import { makeCart, NoAnswer, type Piece, pricesFor, type Product, Refused, type Region, stepsFor } from "@/lib/medusa"
import { asKnownCustomer, hasCustomers } from "./customer"
import { session } from "./session"

/**
 * Prices of a business customer. Medusa decides them: an approved customer is in a customer group,
 * and the group has a price list. The shop only asks "what does this cost this person?" and never
 * learns or decides who is approved.
 *
 * Kept answers hold everybody's prices. A person's own are read for each page and laid over a copy,
 * so they can't reach anybody else.
 */
async function forPerson<T>(shop: Storefront, work: (token: string) => Promise<T>): Promise<T | null> {
  if (!hasCustomers(shop)) return null
  try {
    const s = await session(shop)
    return s.state === "active" ? await asKnownCustomer(shop, s.person, async (token) => (token ? work(token) : null)) : null
  } catch (error) {
    // Everybody's price is still a true price. The basket and the payment page ask Medusa again.
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    console.error(JSON.stringify({ event: "own_prices_failed", storefront: shop.id, reason: error.name }))
    return null
  }
}

export async function ownPrices(shop: Storefront, region: Region, list: Product[]): Promise<Product[]> {
  if (!list.length) return list
  const ids = list.map((p) => p.id), found = await forPerson(shop, async (token) => {
    // The table of quantities is an extra: without it the price itself is still right, and so is the basket.
    const [own, steps] = await Promise.all([pricesFor(shop, token, region.id, ids), stepsFor(shop, token, region.id, ids).catch((error: unknown) => {
      if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
      console.error(JSON.stringify({ event: "own_steps_failed", storefront: shop.id, reason: error.name })); return null
    })])
    return { own, steps }
  })
  return found ? list.map((p) => ({ ...p, variants: p.variants.map((v) => {
    const mine = found.own.get(v.id), all = v.calculated_price?.calculated_amount, other = Boolean(mine && mine.calculated_amount !== all), steps = found.steps?.get(v.id)
    if (!other && !steps) return v
    // Everybody's quantity prices are not this person's. Where Medusa doesn't tell us theirs, the page shows none.
    const prices = (steps ?? []).map((x) => ({ ...x, currency_code: region.currency_code, price_list_id: null, rules_count: 0 }))
    return { ...v, prices, ...(steps?.length ? { own_steps: true as const } : {}), ...(other ? { calculated_price: mine, ...(all === undefined ? {} : { public_amount: all }) } : {}) }
  }) })) : list
}

/** A new basket with these goods in it, at the customer's own prices from its first line on. */
export const newCart = async (shop: Storefront, regionId: string, country: string, items?: Piece[]) =>
  (await forPerson(shop, (customer) => makeCart(shop, regionId, country, { customer, items }))) ?? makeCart(shop, regionId, country, { items })
