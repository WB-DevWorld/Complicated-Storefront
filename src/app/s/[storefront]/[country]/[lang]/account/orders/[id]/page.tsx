import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { cache } from "react"
import { hasCustomers, orderOf } from "@/auth/customer"
import { Back, CantCheck, customerPart, word } from "@/auth/parts"
import { session, signedIn } from "@/auth/session"
import { BuyAgain } from "@/components/again"
import { HelpWithOrder } from "@/components/help"
import { ReturnLink } from "@/components/returns"
import { buyerOf } from "@/lib/buyer"
import { riderPaid } from "@/lib/delivery"
import { sums } from "@/lib/discount"
import { kindOf } from "@/lib/medusa"
import { unpaidMomo } from "@/lib/momo"
import { money } from "@/lib/money"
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
  return customerPart(w, async () => { const o = await found(shop, s.person, id); return o && { o, momo: await unpaidMomo(shop, o) } }, (got) => {
    if (!got) notFound()
    const { o, momo } = got
    const m = (n: number) => money(n, o.currency_code, lang)
    const a = o.shipping_address, buyer = buyerOf(o), { off, codes, delivery } = sums(o, true)
    const pay = momo && o.payment_status === "authorized" ? t.momoUnpaid : word(t, "pay", o.payment_status), ship = word(t, "ship", o.fulfillment_status)
    return <>
      <Back href={`${path}/account/orders`}>{t.backToOrders}</Back>
      <h1>{t.orderNo} {o.display_id}</h1>
      <div className="two">
        <div className="panel"><table><tbody>
          {o.items.map((i) => <tr key={i.id}><td>{i.quantity} × {i.product_title} {kindOf(i) && <span className="soft">{kindOf(i)}</span>}{mayWrite(shop) && i.product_handle && <><br /><a href={`${path}/products/${encodeURIComponent(i.product_handle)}/review`} rel="nofollow">{t.writeReview}<span className="unseen">: {i.product_title}</span></a></>}</td><td>{m(i.original_total ?? i.total)}</td></tr>)}
          <tr><td>{t.delivery}</td><td>{riderPaid(o) ? t.toRider : m(delivery)}</td></tr>
          {off > 0 && <tr><td>{t.discount}{codes.length > 0 && ` (${codes.join(", ")})`}</td><td>−{m(off)}</td></tr>}
          <tr><th scope="row">{t.total}</th><td className="price">{m(o.total)}</td></tr>
        </tbody></table></div>
        <div className="panel">
          <p>{t.placedOn} {new Date(o.created_at).toLocaleDateString(lang, { dateStyle: "long", timeZone: "UTC" })}</p>
          {pay && <p>{t.payment}: {pay}</p>}{momo && <p><a className="button" href={`${orderLink(path, shop, o.id)}/pay`}>{t.momoOpen}</a></p>}{ship && <p>{t.status}: {ship}</p>}
          {buyer && <p>{t.buyerFor}: {buyer.business_name}{buyer.tin && ` (TIN ${buyer.tin})`}</p>}
          {a?.address_1 && <><h2>{t.deliverTo}</h2><p>{a.first_name} {a.last_name}<br />{a.address_1}{a.address_2 && <><br />{a.address_2}</>}<br />{a.city}{a.province && `, ${a.province}`}<br />{a.phone}</p></>}
          <BuyAgain w={w} items={o.items} />
          {!momo && <ReturnLink w={w} o={o} here={here} />}
          <HelpWithOrder w={w} o={o} />
        </div>
      </div>
    </>
  })
}
