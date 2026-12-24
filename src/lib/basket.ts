import { redirect } from "next/navigation"
import { cart, market, type Cart } from "./medusa"
import { type Params, where } from "./page"
import { read } from "./session"

export const addressDone = (c: Cart) => Boolean(c.email && c.shipping_address?.address_1 && c.shipping_address.phone)

/** A basket that can be checked out, or the customer goes back to it. */
export async function checkoutBasket(params: Params) {
  const w = await where(params)
  const id = await read(w.shop, "cart", w.country)
  const [c, m] = await Promise.all([id ? cart(w.shop, id) : null, market(w.shop, w.country)])
  if (!c || c.completed_at || !c.items.length || !m?.canPay) redirect(`${w.url}/basket`)
  return { ...w, c, m }
}
