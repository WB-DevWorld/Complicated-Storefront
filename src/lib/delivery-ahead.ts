import { type Choices, choicesIn, looked } from "./basket"
import type { Storefront } from "./config"
import { byRider, offered, offeredFor } from "./delivery"
import { type Life, remember } from "./keep"
import { type Cart, deliveries, type Delivery, makeCart, Refused } from "./medusa"
import { regionsOf } from "./regions"

/**
 * What delivery costs, before anybody has a basket. Medusa answers that only for a basket, so the
 * shop keeps an empty one of its own for each country, for as long as this process runs. Nobody
 * else's basket is ever used. A price that depends on what is in the basket is the one for an empty one.
 */
const ANSWERS: Life = { fresh: 5 * 60_000, most: 60 * 60_000 }
const PATIENCE = 1000, REST = 60_000
const baskets = new Map<string, string>(), resting = new Map<string, number>()

async function ask(s: Storefront, regionId: string, country: string, province: string | undefined, key: string): Promise<Delivery[]> {
  const had = baskets.get(key)
  if (had) try { return offered(await deliveries(s, had)) } catch (error) {
    // Medusa has cleared the basket away. Anything else is a real fault.
    if (!(error instanceof Refused)) throw error
  }
  const { id } = await makeCart(s, regionId, country, undefined, province)
  baskets.set(key, id)
  return offered(await deliveries(s, id))
}

function soon<T>(answer: Promise<T[]>) {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<T[]>((done) => { timer = setTimeout(done, PATIENCE, []) })
  return Promise.race([answer, late]).finally(() => clearTimeout(timer))
}

/** Never a reason to lose the page or to wait long for it: without a quick answer there is none, and the next visitor has it. */
export async function deliveryAhead(s: Storefront, regionId: string, country: string): Promise<Delivery[]> {
  // Medusa tells of the rider only for an address in a region that has one.
  const province = s.delivery.ways.includes("rider") ? s.delivery.riderRegions?.find((r) => regionsOf(country).includes(r)) : undefined
  const key = `${s.id}|${regionId}|${country}|${province ?? ""}`
  // After a fault Medusa is left alone for a minute, or every page view would make another basket.
  if ((resting.get(key) ?? 0) > Date.now()) return []
  return soon(remember(`delivery|${key}`, ANSWERS, () => ask(s, regionId, country, province, key)).catch((error) => {
    resting.set(key, Date.now() + REST)
    console.error(JSON.stringify({ event: "delivery_ahead_failed", shop: s.id, country, reason: String((error as Error).message) }))
    return []
  }))
}

/**
 * The same for a customer's own basket: the choices of the checkout, at the prices for what is in it.
 * Never kept, because the basket changes. Before there is an address Medusa doesn't tell of the
 * rider, so that choice comes from the answer above, and its name says in which region it is.
 */
export function deliveryInBasket(s: Storefront, country: string, c: Cart): Promise<Choices[]> {
  const region = c.shipping_address?.province
  return soon((async () => {
    const [{ stop, groups }, own, ahead] = await Promise.all([looked(s, country, c), deliveries(s, c.id), region ? [] : deliveryAhead(s, c.region_id, country)])
    if (stop) return []
    const list = [...own, ...ahead.filter((o) => byRider(o) && !own.some((x) => x.id === o.id))]
    return choicesIn(s, c, groups, (g) => offeredFor(s, { ...g, region }, list, region ? "address" : "any"))
  })().catch((error) => {
    // A basket that Medusa no longer has is not a fault.
    if (!(error instanceof Refused)) console.error(JSON.stringify({ event: "delivery_ahead_failed", shop: s.id, basket: true, reason: String((error as Error).message) }))
    return []
  }))
}
