import { toldAbroad } from "@/lib/abroad"
import { stillToChoose } from "@/lib/basket"
import { listing, productsById } from "@/lib/catalogue"
import { paymentsClosed } from "@/lib/config"
import { shortFor } from "@/lib/delivery"
import { deliveryInBasket } from "@/lib/delivery-ahead"
import { sums } from "@/lib/discount"
import { type Cart, cart, market, realPrice } from "@/lib/medusa"
import { about, one, type Params, type place, type Search, where } from "@/lib/page"
import { quoteLink } from "@/lib/quotes"
import { ratesFor } from "@/lib/rates"
import { soldLine } from "@/lib/seller"
import { read } from "@/lib/session"
import { writeShared } from "@/lib/shared-basket"
import { soldEach } from "@/lib/sold-by"
import { fill } from "@/text/seo"
import { sendingOf } from "./delivery"
import { noticesOf } from "./notices"
import { summaryOf } from "./summary"

type Where = ReturnType<typeof place>

/** Everything the basket page says and does, with prices ready to print. `basket` is null when nothing is in it. */
export async function basketFacts(params: Params, searchParams: Search) {
  const w = await where(params), { shop, country, path } = w
  const id = await read(shop, "cart", country)
  const [found, rates, asked] = await Promise.all([id ? cart(shop, id) : null, ratesFor(shop), searchParams])
  const c = found && !found.completed_at && found.items.length ? found : null, error = one(asked.error)
  return {
    w,
    /** The code of a message for the customer, for `<Notice>`. Every form sends people back here with one, so the page must show it. */
    error,
    basket: c && await filled(w, c, rates, error),
    /** Where the forms of a line go (`<LineQuantity>`, `<LineRemove>`), and the next step. */
    update: `${path}/basket/update`, next: `${path}/checkout`,
    /** Others of the same kind as what is in the basket, or else the newest. Asked for on its own, because it is never a reason to wait for the page or to lose it. */
    alike: async (limit: number) => {
      const list = await alike(w, c, limit).catch(() => null)
      return list?.products.length ? { products: list.products, selling: { w, currency: list.currency, rates } } : null
    },
  }
}
export type BasketFacts = Awaited<ReturnType<typeof basketFacts>>
export type Filled = NonNullable<BasketFacts["basket"]>

async function filled(w: Where, c: Cart, rates: Awaited<ReturnType<typeof ratesFor>>, error?: string) {
  const { shop, country, lang, t, url } = w
  const [by, sending, known] = await Promise.all([soldEach(shop, c), deliveryInBasket(shop, country, c), productsIn(w, c)])
  // Chosen in the checkout before, and still on offer. Without an answer about what is on offer, the basket's own word counts.
  const sellers = [...new Set(by.values())], several = shop.marketplace && sellers.length > 1, offers = sending.some((x) => x.options.length)
  const chosen = c.shipping_methods.length > 0 && (!offers || !stillToChoose(shop, c, sending)), way = sending.length === 1 ? sending[0]!.chosen : undefined
  const { lines, sum } = summaryOf(w, c, { chosen, by: several ? by : undefined, delivery: way ? shortFor(way, t, lang, sellers).name : sending.length > 1 ? fill(t.sellersCount, { count: String(sending.length) }) : undefined })
  const s = sums(c, chosen), shared = shop.shareBasket && writeShared(c.items)
  return {
    lines: lines.map((line, n) => {
      const i = c.items[n]!, p = known.get(i.product_id)
      return { ...line,
        /** What to know before buying, for `<Heed>`. A theme shows them all and cuts none (issue 124, D7). */
        notices: noticesOf(p ?? { metadata: null }, t),
        /** The one meant, when the shop was told that something has no price any more. */
        priceless: error === "no_price" && Boolean(p?.variants.some((v) => v.id === i.variant_id && !realPrice(v.calculated_price))) }
    }),
    sum, /** The total in the visitor's own money, about. */ local: about(rates, s.total, c.currency_code, country, lang),
    /** Who sells these goods, in one sentence. */
    sold: sellers.length ? soldLine(w, sellers) : null,
    /** What buyers in this country have to know, such as duties. */
    told: toldAbroad(w, c.currency_code),
    /** Nobody can pay just now, so there is no way to the checkout. */
    closed: paymentsClosed(),
    /** What each way of delivery costs for this basket, for `<SendingBasket>`. */
    sending: sendingOf(w, sending, c.currency_code, s.goods, sellers),
    /** Links that put these goods in somebody else's basket, or ask for a quotation. Null where the shop has that off. */
    share: shared ? `${url}/basket/shared?p=${shared}` : null, quote: quoteLink(w, c.items),
  }
}

/** The products behind the lines, for what to know before buying. Never a reason to lose the basket. */
async function productsIn({ shop, country }: Where, c: Cart) {
  try {
    const m = await market(shop, country)
    return new Map((m ? await productsById(shop, m.region, [...new Set(c.items.map((i) => i.product_id))]) : []).map((p) => [p.id, p]))
  } catch { return new Map<string, never>() }
}
async function alike({ shop, country }: Where, c: Cart | null, limit: number) {
  const m = await market(shop, country), mine = new Set(c?.items.map((i) => i.product_id))
  if (!m) return null
  const categoryIds = mine.size ? [...new Set((await productsById(shop, m.region, [...mine])).flatMap((p) => p.categories?.at(-1)?.id ?? []))] : []
  const newest = async (more: object) => (await listing(shop, m.region, { ...more, filters: { inStock: true }, sort: "newest", limit: limit + Math.min(mine.size, 20), offset: 0 })).products.filter((p) => !mine.has(p.id)).slice(0, limit)
  const same = categoryIds.length ? await newest({ categoryIds }) : []
  return { products: same.length ? same : await newest({}), currency: m.region.currency_code }
}
