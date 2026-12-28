import { redirect } from "next/navigation"
import { worthStops } from "./abroad"
import { paymentsClosed, type Storefront } from "./config"
import { cart, deliveries, market, productFacts, type Cart } from "./medusa"
import { keptNow, offeredFor } from "./delivery"
import { type Params, where } from "./page"
import { review } from "./seller"
import { read } from "./session"

export const addressDone = (c: Cart) => Boolean(c.email && c.shipping_address?.address_1 && c.shipping_address.phone)

export async function looked(shop: Storefront, country: string, c: Cart) {
  const found = review(shop, country, c, await productFacts(shop, [...new Set(c.items.map((i) => i.product_id))]))
  return found.stop || !worthStops(shop, country, c.items.reduce((n, i) => n + i.total, 0)) ? found : { ...found, stop: "worth" as const }
}

/** The delivery choices of this basket, read fresh. One that was chosen earlier and isn't here any more has to be chosen again. */
export const choicesFor = async (shop: Storefront, c: Cart, { companies, collect }: { companies: string[]; collect: boolean }) =>
  keptNow(shop, offeredFor(shop, { companies, collect, region: c.shipping_address?.province }, await deliveries(shop, c.id)))

/** A basket that can be checked out, or the customer goes back to it. */
export async function checkoutBasket(params: Params) {
  const w = await where(params)
  if (paymentsClosed()) redirect(`${w.url}/basket`)
  const id = await read(w.shop, "cart", w.country)
  const [c, m] = await Promise.all([id ? cart(w.shop, id) : null, market(w.shop, w.country)])
  if (!c || c.completed_at || !c.items.length || !m?.canPay) redirect(`${w.url}/basket`)
  const { stop, collect, sellers, companies } = await looked(w.shop, w.country, c)
  if (stop) redirect(`${w.url}/basket?error=${stop}`)
  return { ...w, c, m, collect, sellers, companies }
}
