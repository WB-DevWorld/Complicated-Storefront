import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Icon, Notice } from "@/components"
import { LineQuantity, LineRemove } from "@/components/basket/lines"
import { ShareBasket } from "@/components/basket/share"
import { Heed } from "@/components/catalogue/heed"
import { Products, type Selling } from "@/components/catalogue/product-card"
import { SendingBasket } from "@/components/catalogue/sending"
import { Code, DeliveryLine, LinePicture, Off, Way } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
import { noticesOf } from "@/commerce/notices"
import { toldAbroad } from "@/lib/abroad"
import { listing, productsById } from "@/lib/catalogue"
import { paymentsClosed } from "@/lib/config"
import { stillToChoose } from "@/lib/basket"
import { riderPaid, shortFor } from "@/lib/delivery"
import { deliveryInBasket } from "@/lib/delivery-ahead"
import { sums } from "@/lib/discount"
import { type Cart, cart, kindOf, market, realPrice } from "@/lib/medusa"
import { money } from "@/lib/money"
import { about, one, type Params, type Search, where } from "@/lib/page"
import { quoteLink } from "@/lib/quotes"
import { ratesFor } from "@/lib/rates"
import { soldLine } from "@/lib/seller"
import { read } from "@/lib/session"
import { soldEach } from "@/lib/sold-by"
import { fill } from "@/text/seo"

/** As many as fit in one row on a wide screen. */
const MORE = 6
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: t.basket, robots: { index: false } }
}
export default async function Basket({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, country, lang, t, path } = w
  const id = await read(shop, "cart", country)
  const [c, rates] = await Promise.all([id ? cart(shop, id) : null, ratesFor(shop)])
  const error = one((await searchParams).error), notice = <Notice t={t} code={error} />
  if (!c || c.completed_at || !c.items.length) return <><Way w={w} at={0} />{notice}<div className="nothing"><Icon name="basket" /><h1>{t.basketEmpty}</h1><p><Link className="button" href={path}>{t.keepShopping}</Link></p></div>
    <Suspense><AlsoLike w={w} rates={rates} /></Suspense></>
  const [by, sending, known] = await Promise.all([soldEach(shop, c), deliveryInBasket(shop, country, c), productsIn(shop, country, c)])
  // Chosen in the checkout before, and still on offer. Without an answer about what is on offer, the basket's own word counts.
  const sellers = [...new Set(by.values())], several = shop.marketplace && sellers.length > 1, offers = sending.some((x) => x.options.length)
  const chosen = c.shipping_methods.length > 0 && (!offers || !stillToChoose(shop, c, sending)), way = sending.length === 1 ? sending[0]!.chosen : undefined
  const m = (n: number) => money(n, c.currency_code, lang), s = sums(c, chosen), local = about(rates, s.total, c.currency_code, country, lang)
  const quote = quoteLink(w, c.items), told = toldAbroad(w, c.currency_code)
  // Which one it is, when the shop was told that something has no price any more.
  const priceless = (i: Cart["items"][number]) => error === "no_price" && known.get(i.product_id)?.variants.some((v) => v.id === i.variant_id && !realPrice(v.calculated_price))
  const line = (id: string, name: string) => ({ action: `${path}/basket/update`, line: id, name, words: { quantity: t.quantity, fewer: t.fewer, more: t.more, update: t.update, remove: t.remove, failed: t.e_no_answer } })
  return <>
    <Way w={w} at={0} />
    <h1 className="unseen">{t.basket}</h1>{notice}
    <div className="till">
      <section className="panel bag" aria-label={t.items}>
        <p className="heads" aria-hidden><span>{t.product}</span><span>{t.price}</span><span>{t.quantity}</span><span>{t.subtotal}</span></p>
        <ul>{c.items.map((i) => <li key={i.id}>
          <LineRemove {...line(i.id, i.product_title)} />
          <LinePicture w={w} line={i} sizes="6rem" />
          <div className="what"><h2><Link href={`${path}/products/${i.product_handle}`}>{i.product_title}</Link></h2>{kindOf(i) && <p className="soft">{kindOf(i)}</p>}{several && by.has(i.id) && <p className="soft">{t.soldBy} {by.get(i.id)}</p>}<Heed small title={t.heed} notices={noticesOf(known.get(i.product_id) ?? { metadata: null }, t)} />{priceless(i) && <p className="notice">{t.noPriceNow}</p>}</div>
          <p><span className="label">{t.price}</span>{m(i.unit_price)}</p>
          <div><span className="label" aria-hidden>{t.quantity}</span><LineQuantity {...line(i.id, i.product_title)} quantity={i.quantity} /></div>
          <p><span className="label">{t.subtotal}</span><span className="price">{m(i.original_total ?? i.total)}</span></p>
        </li>)}</ul>
        <Code w={w} codes={s.codes} at="basket" />
        <ShareBasket w={w} c={c} />
        {quote && <p className="send-on"><Link href={quote} prefetch={false}>{t.quoteBasket}</Link></p>}
      </section>
      <section className="panel sum"><h2>{t.basketTotal}</h2>
        <dl><div><dt>{t.subtotal}</dt><dd>{m(s.goods)}</dd></div>
          <DeliveryLine t={t} name={way ? shortFor(way, t, lang, sellers).name : sending.length > 1 && fill(t.sellersCount, { count: String(sending.length) })} rider={riderPaid(c)} price={chosen ? s.delivery : undefined} m={m} />
          <Off t={t} s={s} m={m} />
          <div className="all"><dt>{t.total}</dt><dd className="price">{m(s.total)}</dd></div></dl>
        {local && <p className="soft">{t.about} {local}</p>}
        {sellers.length > 0 && <p className="soft">{soldLine(w, sellers)}</p>}
        {told.length > 0 && <p className="soft">{told.join(" ")}</p>}
        {paymentsClosed() ? <p className="notice" role="status">{t.paymentsClosed}</p> : <p><Link className="button" href={`${path}/checkout`} prefetch={false}>{t.checkout}</Link></p>}<p><Link href={path}>{t.keepShopping}</Link></p>
        <SendingBasket w={w} choices={sending} currency={c.currency_code} goods={s.goods} sellers={sellers} />
        <PageLinks w={w} of={["delivery", "returns"]} />
      </section>
    </div>
    <Suspense><AlsoLike w={w} c={c} rates={rates} /></Suspense>
  </>
}

/** Others of the same kind as what is in the basket, or else the newest. Never a reason to lose the page. */
async function AlsoLike({ w, c, rates }: { w: Awaited<ReturnType<typeof where>>; c?: Cart; rates: Selling["rates"] }) {
  const { shop, country, t } = w, mine = new Set(c?.items.map((i) => i.product_id))
  const found = await (async () => {
    const m = await market(shop, country)
    if (!m) return null
    const categoryIds = mine.size ? [...new Set((await productsById(shop, m.region, [...mine])).flatMap((p) => p.categories?.at(-1)?.id ?? []))] : []
    const newest = async (more: object) => (await listing(shop, m.region, { ...more, filters: { inStock: true }, sort: "newest", limit: MORE + Math.min(mine.size, 20), offset: 0 })).products.filter((p) => !mine.has(p.id)).slice(0, MORE)
    const alike = categoryIds.length ? await newest({ categoryIds }) : []
    return { list: alike.length ? alike : await newest({}), currency: m.region.currency_code }
  })().catch(() => null)
  return found?.list.length ? <section className="section"><h2>{mine.size ? t.alsoLike : t.newest}</h2><Products list={found.list} rail w={w} currency={found.currency} rates={rates} /></section> : null
}
/** The products behind the lines, for what to know before buying. Never a reason to lose the basket. */
async function productsIn(shop: Selling["w"]["shop"], country: string, c: Cart) {
  try {
    const m = await market(shop, country)
    return new Map((m ? await productsById(shop, m.region, [...new Set(c.items.map((i) => i.product_id))]) : []).map((p) => [p.id, p]))
  } catch { return new Map<string, never>() }
}
