import type { Storefront } from "./config"
import { offered } from "./delivery"
import { type Life, remember } from "./keep"
import { deliveries, type Delivery, makeCart, Refused } from "./medusa"

/**
 * What delivery costs, before anybody has a basket. Medusa answers that only for a basket, so the
 * shop keeps an empty one of its own for each country, for as long as this process runs. Nobody
 * else's basket is ever used. A price that depends on what is in the basket is the one for an empty one.
 */
const ANSWERS: Life = { fresh: 5 * 60_000, most: 60 * 60_000 }
const PATIENCE = 1000, REST = 60_000
const baskets = new Map<string, string>(), resting = new Map<string, number>()

async function ask(s: Storefront, regionId: string, country: string, key: string): Promise<Delivery[]> {
  const had = baskets.get(key)
  if (had) try { return offered(await deliveries(s, had)) } catch (error) {
    // Medusa has cleared the basket away. Anything else is a real fault.
    if (!(error instanceof Refused)) throw error
  }
  const { id } = await makeCart(s, regionId, country)
  baskets.set(key, id)
  return offered(await deliveries(s, id))
}

function soon(answer: Promise<Delivery[]>) {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<Delivery[]>((done) => { timer = setTimeout(done, PATIENCE, []) })
  return Promise.race([answer, late]).finally(() => clearTimeout(timer))
}

/** Never a reason to lose the page or to wait long for it: without a quick answer there is none, and the next visitor has it. */
export async function deliveryAhead(s: Storefront, regionId: string, country: string): Promise<Delivery[]> {
  const key = `${s.id}|${regionId}|${country}`
  // After a fault Medusa is left alone for a minute, or every page view would make another basket.
  if ((resting.get(key) ?? 0) > Date.now()) return []
  return soon(remember(`delivery|${key}`, ANSWERS, () => ask(s, regionId, country, key)).catch((error) => {
    resting.set(key, Date.now() + REST)
    console.error(JSON.stringify({ event: "delivery_ahead_failed", shop: s.id, country, reason: String((error as Error).message) }))
    return []
  }))
}

/** The same for a customer's own basket, at the prices for what is in it. Never kept: the basket changes. */
export const deliveryNow = (s: Storefront, cart: string) => soon(deliveries(s, cart).then(offered).catch((error) => {
  // A basket that Medusa no longer has is not a fault.
  if (!(error instanceof Refused)) console.error(JSON.stringify({ event: "delivery_ahead_failed", shop: s.id, basket: true, reason: String((error as Error).message) }))
  return []
}))
