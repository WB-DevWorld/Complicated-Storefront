import { sums } from "@/lib/discount"
import { type Cart, kindOf } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { picturesOf } from "@/media/pictures"

/** The basket in the few words the side panel shows. Prices are written here, on the server. */
export function panelOf({ shop, lang, t, path }: ReturnType<typeof place>, c: Cart | null) {
  const items = c && !c.completed_at ? c.items : [], m = (n: number) => money(n, c!.currency_code, lang), s = items.length ? sums(c!, false) : null
  return {
    count: items.reduce((n, i) => n + i.quantity, 0),
    lines: items.map((i) => ({
      id: i.id, title: i.product_title, kind: kindOf(i), href: `${path}/products/${i.product_handle}`, quantity: i.quantity,
      each: m(i.unit_price), picture: picturesOf({ thumbnail: i.thumbnail }, null, shop)[0],
    })),
    total: s ? m(s.total) : "", off: s && s.off > 0 ? `−${m(s.off)}` : "",
    change: `${path}/basket/update`, basket: `${path}/basket`, checkout: `${path}/checkout`,
    words: { quantity: t.quantity, fewer: t.fewer, more: t.more, update: t.update, remove: t.remove, failed: t.e_no_answer, subtotal: t.subtotal, discount: t.discount, seeBasket: t.seeBasket, checkout: t.checkout, empty: t.basketEmpty, keepShopping: t.keepShopping },
  }
}
export type Panel = ReturnType<typeof panelOf>
