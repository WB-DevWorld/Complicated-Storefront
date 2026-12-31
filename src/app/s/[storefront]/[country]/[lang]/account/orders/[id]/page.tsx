import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { cache, Suspense } from "react"
import { hasCustomers, orderOf } from "@/auth/customer"
import { Area, Marks, Steps } from "@/auth/area"
import { CollectBy, Back, CantCheck, customerPart } from "@/auth/parts"
import { session, signedIn } from "@/auth/session"
import { BuyAgain } from "@/components/again"
import { momentIn } from "@/lib/arrives"
import { LinePicture } from "@/components/checkout"
import { HelpWithOrder } from "@/components/help"
import { OrderSellers } from "@/components/order-sellers"
import { OrderParts } from "@/components/order-parts"
import { ReturnLink } from "@/components/returns"
import { buyerOf } from "@/lib/buyer"
import { riderPaid } from "@/lib/delivery"
import { leftOf, sums } from "@/lib/discount"
import { kindOf } from "@/lib/medusa"
import { unpaidMomo } from "@/lib/momo"
import { money } from "@/lib/money"
import { partsOf } from "@/lib/order-parts"
import { orderLink } from "@/lib/order-link"
import { where } from "@/lib/page"
import { mayWrite } from "@/lib/reviews"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; id: string }> }
/** Asked once, for the title and the page. */
const found = cache(orderOf)
const isId = (id: string) => /^\w{1,80}$/.test(id)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shop, t } = await where(params), { id } = await params
  const s = hasCustomers(shop) && isId(id) ? await session(shop) : null
  // The page itself says what went wrong. Its title then has no number.
  const o = s?.state === "active" ? await found(shop, s.person, id).catch(() => null) : null
  return { title: o ? `${t.orderNo} ${o.display_id}` : t.orderNo, robots: { index: false } }
}
export default async function PastOrder({ params }: Props) {
  const w = await where(params)
  const { shop, lang, t, path } = w
  const { id } = await params
  if (!hasCustomers(shop) || !isId(id)) notFound()
  const here = `${path}/account/orders/${id}`
  const s = await signedIn(w, here)
  if (s.state !== "active") return <CantCheck w={w} path={here} />
  return customerPart(w, async () => { const o = await found(shop, s.person, id); if (!o) return o; const [momo, parts] = await Promise.all([unpaidMomo(shop, o), partsOf(shop, o)]); return { o, momo, parts } }, (got) => {
    if (!got) notFound()
    const { o, momo, parts } = got
    const m = (n: number) => money(n, o.currency_code, lang)
    const a = o.shipping_address, buyer = buyerOf(o), { off, codes, delivery } = sums(o, true)
    return <Area w={w} title={`${t.orderNo} ${o.display_id}`} at="/orders">
      <Back href={`${path}/account/orders`}>{t.backToOrders}</Back>
      <section className="panel me-ordered"><header><p>{t.placedOn} <strong>{momentIn(o.created_at, w.country, lang)}</strong></p><Marks w={w} o={o} owing={Boolean(momo)} /></header>
        <Steps w={w} o={o} /><CollectBy w={w} o={o} />{o.fulfillment_status !== "delivered" && o.fulfillment_status !== "canceled" && <p className="soft">{t.stepsNote}</p>}
        {momo && <p className="me-pay"><a className={o.payment_status === "canceled" ? undefined : "button"} href={`${orderLink(path, shop, o.id)}/pay`}>{o.payment_status === "canceled" ? t.momoEnded : t.momoOpen}</a></p>}
      </section>
      {parts && <OrderParts w={w} o={o} parts={parts} here={here} returns={shop.returnRequests} />}
      <div className="me-beside">
        <section className="panel me-bought"><h2>{t.ordered}</h2>
          <ul>{o.items.map((i) => { const to = i.product_handle && `${path}/products/${encodeURIComponent(i.product_handle)}`; return <li key={i.id}>
            <LinePicture w={w} line={i} />
            <div>{to ? <Link href={to} prefetch={false}>{i.product_title}</Link> : i.product_title} {kindOf(i) && <span className="soft">{kindOf(i)}</span>}
              <span className="soft">{i.quantity} × {m(i.unit_price)}</span>{to && mayWrite(shop) && <a href={`${to}/review`} rel="nofollow">{t.writeReview}<span className="unseen">: {i.product_title}</span></a>}</div>
            <span>{m(i.original_total ?? i.total)}</span></li> })}</ul>
          <table><tbody>
            <tr><td>{t.delivery}</td><td>{riderPaid(o) ? t.toRider : m(delivery)}</td></tr>
            {off > 0 && <tr><td>{t.discount}{codes.length > 0 && ` (${codes.join(", ")})`}</td><td>−{m(off)}</td></tr>}
            <tr><th scope="row">{t.total}</th><td className="price">{m(o.total)}</td></tr>
            {o.refunded && <><tr><td>{t.paidBack}</td><td>−{m(o.refunded)}</td></tr><tr><td>{t.paidLeft}</td><td>{m(leftOf(o.total, o.refunded))}</td></tr></>}
          </tbody></table>
        </section>
        <div>
          {a?.address_1 && <section className="panel"><h2>{t.deliverTo}</h2><address>{a.first_name} {a.last_name}<br />{a.address_1}{a.address_2 && <><br />{a.address_2}</>}<br />{a.city}{a.province && `, ${a.province}`}<br />{a.phone}</address></section>}
          {buyer && <section className="panel"><h2>{t.buyerFor}</h2><p>{buyer.business_name}{buyer.tin && ` (TIN ${buyer.tin})`}</p></section>}
          <Suspense><OrderSellers w={w} o={o} here={here} /></Suspense>
          <div className="panel me-then"><BuyAgain w={w} items={o.items} />{!momo && !parts?.some((p) => p.known) && <ReturnLink w={w} o={o} here={here} />}<HelpWithOrder w={w} o={o} /></div>
        </div>
      </div>
    </Area>
  })
}
