import { after } from "next/server"
import { attachCustomer, hasCustomers } from "@/auth/customer"
import { type Cart, cart, complete, copyCart, doubled, joined, NoAnswer, openPayment, order, Refused, reprice, stockOf } from "./medusa"
import { carryCodes, codesOf } from "./discount"
import { offersMomo, unpaidMomo } from "./momo"
import { errorCode, goTo, type place, stepFor } from "./page"
import { emailOrder } from "@/order-email/tell"
import { countBasket, countPieces, sameBasket } from "@/measure/tally"
import { marksOf } from "./campaign"
import { forget, keep, read } from "./session"
import { trouble } from "./trouble"

type Where = ReturnType<typeof place>

/** Which basket went to the payment page. It may no longer be the one the customer is filling. */
export const keepPaying = (w: Where, cartId: string) => keep(w.shop, "pay", `${w.country}/${w.lang}/${cartId}`)

/** Whether an order waits for Mobile Money sent by hand. It isn't counted as an order, nor its goods as sold: nobody tells the shop later that it was paid. */
async function unpaid({ shop }: Where, id: string) {
  const o = offersMomo(shop) ? await order(shop, id) : null
  return Boolean(o && (await unpaidMomo(shop, o)))
}
/** Turns one basket into an order if it is paid. Safe to repeat: Medusa gives one basket one order. */
async function ordered(w: Where, id: string) {
  const result = await complete(w.shop, id)
  if (result.type !== "order") return false
  // The return page may be opened again, also after this server was started anew.
  if ((await read(w.shop, "order", w.country)) !== result.order.id && !(await unpaid(w, result.order.id))) {
    countBasket(w, "order", id)
    countPieces(w, id, result.order.items)
  }
  await keep(w.shop, "order", result.order.id, w.country)
  // After the answer, so nobody waits for an email.
  if (w.shop.orderEmails) after(() => emailOrder(w.shop, result.order.id, "customer"))
  if ((await read(w.shop, "cart", w.country)) === id) await forget(w.shop, "cart", w.country)
  return true
}

/**
 * Medusa's "not enough stock" on the way back from paying: somebody else was given the last piece. It says so before it
 * asks whether this basket is paid, so nobody here knows whether money was taken. While Medusa looks at another
 * customer's payment it holds the goods for them, and lets go if they haven't paid. So one short wait comes first.
 */
const soldOut = (error: unknown) => error instanceof Refused && errorCode(error) === "stock"
const STEADY = 2_500

/** Whether there is less left than this basket needs, so that nobody is sent to pay for it once more. No answer is no reason to stop them. */
export async function goodsGone({ shop }: Where, c: Cart): Promise<Cart["items"]> {
  const stock = await stockOf(shop, c.items.map((i) => i.variant_id)).catch(() => null)
  return stock ? c.items.filter((i) => (stock.get(i.variant_id) ?? 0) < i.quantity) : []
}

export async function settle(w: Where, paying?: string) {
  const id = paying ?? (await read(w.shop, "cart", w.country))
  if (!id) return goTo(`${w.url}/${(await read(w.shop, "order", w.country)) ? "order" : "basket"}`)
  try {
    if (await ordered(w, id).catch((error) => soldOut(error) ? new Promise((go) => setTimeout(go, STEADY)).then(() => ordered(w, id)) : Promise.reject(error))) return goTo(`${w.url}/order`)
  } catch (error) {
    // The basket is kept: the customer may have paid, and asking again is safe.
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    trouble("ordersNotMade")
    console.error(JSON.stringify({ event: "complete_failed", storefront: w.shop.id, cart: id, reason: error.message }))
    if (soldOut(error)) return goTo(`${w.url}/waiting?for=gone`)
  }
  return goTo(`${w.url}/waiting`)
}

/** Makes the order that is paid afterwards, with Mobile Money by hand. Its page then says how. */
export async function orderFirst(w: Where, id: string) {
  try {
    return goTo(`${w.url}/${(await ordered(w, id)) ? "order" : "checkout/pay?error=refused"}`)
  } catch (error) {
    const code = errorCode(error)
    // It may have been made all the same. The basket is kept, and asking again gives the same order.
    if (code === "no_answer") { trouble("ordersNotMade"); return goTo(`${w.url}/waiting?for=order`) }
    return goTo(`${w.url}/${stepFor(code)}?error=${code}`)
  }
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
 * A basket with two lines of one variant is never changed or paid either: its copy has them in one.
 *
 * Gives "order" when it was paid already, the copy's id, or null when the basket itself may be changed.
 */
export async function setAside(w: Where, c: Cart, items: { variant_id: string; quantity: number }[] = c.items) {
  if (!openPayment(c) && !doubled(c)) return null
  // Medusa refuses a basket that is not paid. No answer is different: then nothing may be changed.
  const paid = openPayment(c) && await ordered(w, c.id).catch((e) => { if (e instanceof Refused) return false; throw e })
  if (paid) return "order"
  const { id, leftOut } = await copyCart(w.shop, c, w, items, await marksOf(w.shop))
  sameBasket(c.id, id)
  await attachCustomer(w.shop, id, c.email)
  // Now, as a code may ask for the delivery or for who the customer is.
  await carryCodes(w.shop, id, codesOf(c))
  await keep(w.shop, "cart", id, w.country)
  if (leftOut) throw new LeftOut()
  return id
}

/**
 * Puts a long list in the basket. Medusa takes one line at a time into a basket (50 took 17 seconds),
 * but makes a new basket with all of them in under a second. So the customer gets a copy of the
 * basket with everything in it. What there is not enough of stays as it was, and the first reason
 * comes back; the rest goes in.
 */
export async function addMany(w: Where, c: Cart, list: { variant: string; quantity: number }[]) {
  const all = new Map(joined(c.items).map((i) => [i.variant_id, i.quantity]))
  const stock = await stockOf(w.shop, [...new Set(list.map((x) => x.variant))])
  let refused: Refused | undefined, added = 0
  for (const x of list) {
    const total = (all.get(x.variant) ?? 0) + x.quantity, most = stock.get(x.variant)
    if (most === undefined) refused ??= new Refused(400, "not_found", "Not sold in this shop")
    else if (total > most) refused ??= new Refused(400, "insufficient_inventory", "Not enough stock")
    else { all.set(x.variant, total); added++ }
  }
  if (added) {
    const { id, leftOut } = await copyCart(w.shop, c, w, [...all].map(([variant_id, quantity]) => ({ variant_id, quantity })), await marksOf(w.shop))
    sameBasket(c.id, id)
    await attachCustomer(w.shop, id, c.email)
    await carryCodes(w.shop, id, codesOf(c))
    // A signed-in customer's own prices.
    if (hasCustomers(w.shop)) await reprice(w.shop, { id, region_id: c.region_id })
    await keep(w.shop, "cart", id, w.country)
    if (leftOut) refused ??= new LeftOut()
    return { id, refused, added }
  }
  return { id: c.id, refused, added }
}

/** The basket a form is about. */
export async function ownCart(w: Where) {
  const id = await read(w.shop, "cart", w.country)
  const c = id ? await cart(w.shop, id) : null
  return c && !c.completed_at ? c : null
}
