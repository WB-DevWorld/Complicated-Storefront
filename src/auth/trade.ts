import type { Storefront } from "@/lib/config"
import { makeCart, NoAnswer, pricesFor, type Product, Refused, type Region } from "@/lib/medusa"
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
  const own = await forPerson(shop, (token) => pricesFor(shop, token, region.id, list.map((p) => p.id)))
  return own ? list.map((p) => ({ ...p, variants: p.variants.map((v) => {
    const mine = own.get(v.id), all = v.calculated_price?.calculated_amount
    if (!mine || mine.calculated_amount === all) return v
    // The public quantity prices are not this person's, and Medusa does not tell us theirs.
    return { ...v, calculated_price: mine, prices: [], ...(all === undefined ? {} : { public_amount: all }) }
  }) })) : list
}

/** A new basket, with the customer's own prices from its first line on. */
export const newCart = async (shop: Storefront, regionId: string, country: string) =>
  (await forPerson(shop, (token) => makeCart(shop, regionId, country, token))) ?? makeCart(shop, regionId, country)
