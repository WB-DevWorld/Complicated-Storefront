import { riderPaid } from "@/lib/delivery"
import { leftOf, sums } from "@/lib/discount"
import { type Cart, kindOf } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { picturesOf } from "@/media/pictures"

type Where = Pick<ReturnType<typeof place>, "shop" | "lang" | "t" | "path">
/** A basket or a placed order, as far as its lines and amounts go. */
export type Counted = Pick<Cart, "items" | "currency_code" | "total" | "shipping_total" | "original_shipping_total" | "discount_total" | "promotions"> & Partial<Pick<Cart, "shipping_methods">> & { refunded?: number }

/**
 * What is in a basket or an order and what it comes to, ready to print. The amounts always add up: goods and
 * delivery before any discount, what comes off, and the total. Medusa works them all out.
 */
export function summaryOf({ shop, lang, t, path }: Where, c: Counted, { chosen, delivery, by }: { /** Delivery is chosen, so its price counts. */ chosen: boolean; /** Its name. */ delivery?: string; /** Who sells each line, when several do. */ by?: Map<string, string> }) {
  const m = (n: number) => money(n, c.currency_code, lang), s = sums(c, chosen), refunded = c.refunded ?? 0
  return {
    lines: c.items.map((i) => ({
      id: i.id, title: i.product_title, /** Which size or kind. Empty when the title says it. */ kind: kindOf(i), href: `${path}/products/${i.product_handle}`, picture: picturesOf({ thumbnail: i.thumbnail }, null, shop)[0],
      quantity: i.quantity, each: m(i.unit_price), /** Before any discount. */ total: m(i.original_total ?? i.total), /** Only when several sell in this basket. */ seller: by?.get(i.id),
    })),
    sum: {
      goods: m(s.goods),
      /** `price` is null until delivery is chosen, and every page has to say so. `rider`: the customer pays the rider, which is never called free. */
      delivery: { name: delivery, price: !chosen ? null : s.delivery === 0 ? t.free : m(s.delivery), rider: chosen && riderPaid(c) },
      off: s.off > 0 ? m(s.off) : null, /** The discount codes in use. */ codes: s.codes, total: m(s.total),
      /** After money was paid back: how much, and what the order came to in the end. */
      back: refunded > 0 ? { paid: m(refunded), left: m(leftOf(s.total, refunded)) } : null,
    },
  }
}
export type Summed = ReturnType<typeof summaryOf>
