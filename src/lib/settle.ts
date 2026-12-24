import { attachCustomer } from "@/auth/customer"
import { type Cart, cart, complete, copyCart, NoAnswer, openPayment, Refused } from "./medusa"
import { goTo, type place } from "./page"
import { countBasket, sameBasket } from "@/measure/tally"
import { forget, keep, read } from "./session"

type Where = ReturnType<typeof place>

/** Which basket went to the payment page. It may no longer be the one the customer is filling. */
export const keepPaying = (w: Where, cartId: string) => keep(w.shop, "pay", `${w.country}/${w.lang}/${cartId}`)

/** Turns one basket into an order if it is paid. Safe to repeat: Medusa gives one basket one order. */
async function ordered(w: Where, id: string) {
  const result = await complete(w.shop, id)
  if (result.type !== "order") return false
  // The return page may be opened again, also after this server was started anew.
  if ((await read(w.shop, "order", w.country)) !== result.order.id) countBasket(w, "order", id)
  await keep(w.shop, "order", result.order.id, w.country)
  if ((await read(w.shop, "cart", w.country)) === id) await forget(w.shop, "cart", w.country)
  return true
}

export async function settle(w: Where, paying?: string) {
  const id = paying ?? (await read(w.shop, "cart", w.country))
  if (!id) return goTo(`${w.url}/${(await read(w.shop, "order", w.country)) ? "order" : "basket"}`)
  try {
    if (await ordered(w, id)) return goTo(`${w.url}/order`)
  } catch (error) {
    // The basket is kept: the customer may have paid, and asking again is safe.
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    console.error(JSON.stringify({ event: "complete_failed", storefront: w.shop.id, cart: id, reason: error.message }))
  }
  return goTo(`${w.url}/waiting`)
}

/** The copy is the customer's basket now, without a product that can't be had any more. They must see that before going on. */
export class LeftOut extends Refused {
  constructor() { super(400, "left_out", "A product was left out of the copy") }
}

/**
 * Once a basket has been sent to a payment page it is never changed. The page may still be open, and
 * money paid there for a basket that has moved on would belong to no order. The customer carries on
 * with a copy; the first basket still becomes an order if it is paid.
 *
 * Gives "order" when it was paid already, the copy's id, or null when the basket itself may be changed.
 */
export async function setAside(w: Where, c: Cart, items: { variant_id: string; quantity: number }[] = c.items) {
  if (!openPayment(c)) return null
  // Medusa refuses a basket that is not paid. No answer is different: then nothing may be changed.
  const paid = await ordered(w, c.id).catch((e) => { if (e instanceof Refused) return false; throw e })
  if (paid) return "order"
  const { id, leftOut } = await copyCart(w.shop, c, w.country, items.map(({ variant_id, quantity }) => ({ variant_id, quantity })))
  sameBasket(c.id, id)
  await attachCustomer(w.shop, id, c.email)
  await keep(w.shop, "cart", id, w.country)
  if (leftOut) throw new LeftOut()
  return id
}

/** The basket a form is about. */
export async function ownCart(w: Where) {
  const id = await read(w.shop, "cart", w.country)
  const c = id ? await cart(w.shop, id) : null
  return c && !c.completed_at ? c : null
}
