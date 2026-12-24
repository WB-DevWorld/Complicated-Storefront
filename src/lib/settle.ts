import { complete, NoAnswer, Refused } from "./medusa"
import { goTo, type place } from "./page"
import { forget, keep, read } from "./session"

/** Turns a paid basket into an order. Safe to repeat: Medusa gives one basket one order. */
export async function settle(w: ReturnType<typeof place>) {
  const id = await read(w.shop, "cart", w.country)
  if (!id) return goTo(`${w.url}/${(await read(w.shop, "order", w.country)) ? "order" : "basket"}`)
  try {
    const result = await complete(w.shop, id)
    if (result.type === "order") {
      await keep(w.shop, "order", result.order.id, w.country)
      await forget(w.shop, "cart", w.country)
      return goTo(`${w.url}/order`)
    }
  } catch (error) {
    // The basket is kept: the customer may have paid, and asking again is safe.
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    console.error(JSON.stringify({ event: "complete_failed", storefront: w.shop.id, cart: id, reason: error.message }))
  }
  return goTo(`${w.url}/waiting`)
}
