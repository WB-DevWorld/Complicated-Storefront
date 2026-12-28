import type { Choices } from "@/lib/basket"
import { byBus, byRider, clockOf, dearDelivery, priceOf, shortFor } from "@/lib/delivery"
import type { Delivery } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { daysLine } from "@/lib/signals"

type Where = Pick<ReturnType<typeof place>, "shop" | "country" | "lang" | "t">

/** Ways of delivery with their words and prices. `sellers`: whom the page names already, so that no way repeats it. */
export function waysOf(w: Where, list: Delivery[], currency: string, sellers: string[]) {
  const { shop, lang, t } = w
  return {
    /** The days on which nothing goes, when they are near. */
    days: daysLine(w, list),
    list: list.map((o) => {
      const amount = priceOf(o)!, rider = byRider(o)
      return {
        id: o.id, ...shortFor(o, t, lang, sellers), /** Paid to the rider, and so never called free. */ rider, price: rider ? t.toRider : amount === 0 ? t.free : money(amount, currency, lang),
        /** When it comes, for `<Arrives>`: which sentence is true depends on the hour. It stands in place of `note`. */
        clock: clockOf(shop, o, t, lang, list),
        /** The customer has to name a bus station. */
        bus: byBus(o),
      }
    }),
  }
}
export type Ways = ReturnType<typeof waysOf>

/** What each way of delivery costs for a basket. Null when nothing is known about it. `goods` is what the goods cost. */
export function sendingOf(w: Where, choices: Choices[], currency: string, goods: number, sellers: string[]) {
  const { t } = w, several = choices.length > 1, all = choices.flatMap((x) => x.options), dear = !several && dearDelivery(all, goods)
  return all.length ? {
    /** A sentence to say first: one delivery for everything, or one for each seller. */
    told: several ? t.sellersPay : dear ? `${t.oneDelivery}${dear.pickup ? ` ${t.orPickup}` : ""}` : null,
    /** One for each seller. `seller` is null when there is one only. */
    groups: several ? choices.flatMap((x) => (x.options.length ? [{ key: x.place ?? "", seller: x.seller ?? t.sellerOther, ...waysOf(w, x.options, currency, x.seller ? [x.seller] : []) }] : []))
      : [{ key: "", seller: null, ...waysOf(w, all, currency, sellers) }],
  } : null
}
export type SendingFacts = NonNullable<ReturnType<typeof sendingOf>>
