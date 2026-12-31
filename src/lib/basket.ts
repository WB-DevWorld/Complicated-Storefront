import { redirect } from "next/navigation"
import { worthStops } from "./abroad"
import { paymentsClosed, type Storefront } from "./config"
import { dayPromised } from "./arrives"
import { cart, type Delivery, deliveries, market, productFacts, waysOn, type Cart } from "./medusa"
import { clockOf, keptNow, offeredFor } from "./delivery"
import { type Params, type place, where } from "./page"
import { type Group, review } from "./seller"
import { read } from "./session"

export const addressDone = (c: Cart) => Boolean(c.email && c.shipping_address?.address_1 && c.shipping_address.phone)

export async function looked(shop: Storefront, country: string, c: Cart) {
  const found = review(shop, country, c, await productFacts(shop, [...new Set(c.items.map((i) => i.product_id))]))
  return found.stop || !worthStops(shop, country, c.items.reduce((n, i) => n + i.total, 0)) ? found : { ...found, stop: "worth" as const }
}

/** One seller's part of a basket, what can be chosen for it now, and what was. */
export type Choices = Group & { options: Delivery[]; chosen?: Delivery }
/** `options` for each seller in the basket. */
export const choicesIn = (shop: Storefront, c: Cart, groups: Group[], options: (g: Group) => Delivery[]): Choices[] => groups.map((g) => {
  const all = options(g)
  return { ...g, options: all, chosen: all.find((o) => waysOn(shop, c).some((m) => m.shipping_option_id === o.id)) }
})
/** Asks for something the page will need, beside the question it waits for first. A fault shows where the answer is used, and only there. */
export function ahead<T>(work: Promise<T>) { work.catch(() => null); return work }
/** The delivery choices of this basket for each of its sellers, read fresh: `asked` is the same question, sent a moment earlier. One that was chosen earlier and isn't here any more has to be chosen again. */
export async function choicesFor(shop: Storefront, c: Cart, { groups }: { groups: Group[] }, asked?: Promise<Delivery[]> | null) {
  const list = await (asked ?? deliveries(shop, c.id))
  return choicesIn(shop, c, groups, (g) => keptNow(shop, offeredFor(shop, { ...g, region: c.shipping_address?.province }, list)))
}
/** Whether something on the basket was chosen that is no longer on offer, or belongs to a seller whose goods were taken out. It would still be charged. */
export const outOfDate = (shop: Storefront, c: Cart, choices: Choices[]) => waysOn(shop, c).some((m) => !choices.some((x) => x.chosen?.id === m.shipping_option_id))
/** Where the customer has to go before this basket can be paid. Null when each seller's delivery is chosen, and nothing else is. */
export const stillToChoose = (shop: Storefront, c: Cart, choices: Choices[]) =>
  outOfDate(shop, c, choices) ? "/checkout/delivery?error=delivery_again" : choices.every((x) => x.chosen) ? null : "/checkout/delivery"
/** The days on which the chosen deliveries would come if they were paid now, in one word to compare. Undefined when none has a day. */
export function daysPromised({ shop, t, lang }: Pick<ReturnType<typeof place>, "shop" | "t" | "lang">, choices: Choices[], now: number) {
  const days = choices.map((x) => { const clock = x.chosen && clockOf(shop, x.chosen, t, lang, x.options); return (clock && dayPromised(clock, now)) ?? "" })
  return days.some(Boolean) ? days.join(",") : undefined
}

/** A basket that can be checked out, or the customer goes back to it. `also` asks Medusa for more about it at the same time, by its id. */
export async function checkoutBasket<T = null>(params: Params, also?: (shop: Storefront, id: string) => T) {
  const w = await where(params)
  if (paymentsClosed()) redirect(`${w.url}/basket`)
  const id = await read(w.shop, "cart", w.country)
  const more = id && also ? also(w.shop, id) : null
  const [c, m] = await Promise.all([id ? cart(w.shop, id) : null, market(w.shop, w.country)])
  if (!c || c.completed_at || !c.items.length || !m?.canPay) redirect(`${w.url}/basket`)
  const { stop, collect, sellers, groups } = await looked(w.shop, w.country, c)
  if (stop) redirect(`${w.url}/basket?error=${stop}`)
  /** Who sells each line, where a page has to say it: several do. */
  const by = groups.length > 1 ? new Map(groups.flatMap((g) => g.lines.map((id) => [id, g.seller ?? w.t.sellerOther] as const))) : undefined
  return { ...w, c, m, collect, sellers, groups, by, more }
}
