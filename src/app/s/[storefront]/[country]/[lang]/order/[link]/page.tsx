import { Email } from "@/components/email"
import type { Metadata } from "next"
import Link from "next/link"
import { findsOrders } from "@/auth/find-order"
import { KeepOrder } from "@/auth/keep-order"
import { CollectBy, progress, word } from "@/auth/parts"
import { BuyAgain } from "@/components/again"
import { Summary } from "@/components/checkout"
import { HelpWithOrder } from "@/components/help"
import { OrderParts } from "@/components/order-parts"
import { ReturnLink } from "@/components/returns"
import { followedOrder, order } from "@/lib/medusa"
import { unpaidMomo } from "@/lib/momo"
import { partsOf, sellersOf } from "@/lib/order-parts"
import { openOrder, stillOpen } from "@/lib/order-link"
import { one, type Params, type Search, where } from "@/lib/page"
import { soldLine } from "@/lib/seller"
import { soldBy } from "@/lib/sold-by"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: t.yourOrder, robots: { index: false, follow: false } }
}
/**
 * An order, for whoever has its private link. No name, address, phone number or email: a link is
 * passed on more easily than a password. A link that is not this shop's, or too old, says the same
 * for every reason.
 */
export default async function Follow({ params, searchParams }: { params: Promise<{ storefront: string; country: string; lang: string; link: string }>; searchParams: Search }) {
  const w = await where(params), { shop, lang, t } = w
  const { phone, email } = shop.brand
  const contact = (phone || email) && <p>{t.mailAsk} {phone && <a href={`tel:${phone}`}>{phone}</a>} {email && <Email to={email} />}</p>
  const { link } = await params, id = openOrder(shop, link), o = id ? await followedOrder(shop, id) : null
  if (!o || !stillOpen(o.created_at)) return <div className="panel"><h1>{t.linkEnded}</h1><p>{t.linkEndedBody}</p>{findsOrders(shop) && <p><Link className="button" href={`${w.path}/order/find`} prefetch={false}>{t.findOrder}</Link></p>}{contact}</div>
  // Only for an order that isn't paid is Medusa asked for the email, which opens its Mobile Money. The page never shows it.
  const whole = /^(authorized|canceled)$/.test(o.payment_status ?? "") ? await order(shop, o.id) : null, momo = whole && (await unpaidMomo(shop, whole))
  const pay = momo && o.payment_status === "authorized" ? t.momoUnpaid : word(t, "pay", o.payment_status)
  const ship = progress(t, o)
  const [sellers, parts] = await Promise.all([soldBy(shop, o), partsOf(shop, o)]), keep = one((await searchParams).keep), here = `${w.path}/order/${link}`
  const told = <div className="panel">{keep === "later" && <p className="notice" role="alert">{t.keepOrderLater}</p>}<h1>{t.orderNo} {o.display_id}</h1>
      <p>{t.placedOn} {new Date(o.created_at).toLocaleDateString(lang, { dateStyle: "long", timeZone: "UTC" })}</p>
      {pay && <p>{t.payment}: <strong>{pay}</strong></p>}{momo && <p><Link className={o.payment_status === "canceled" ? undefined : "button"} href={`${w.path}/order/${link}/pay`} prefetch={false}>{o.payment_status === "canceled" ? t.momoEnded : t.momoOpen}</Link></p>}{ship && ship !== pay && <p>{t.status}: <strong>{ship}</strong></p>}<CollectBy w={w} o={o} />
      <p className="soft">{t.linkPrivate}</p>{contact}<KeepOrder w={w} o={o} refused={keep === "no"} /><BuyAgain w={w} items={o.items} />{!momo && !parts?.some((p) => p.known) && <ReturnLink w={w} o={o} here={here} />}<HelpWithOrder w={w} o={o} /></div>
  return <div className="till">
    {parts ? <div>{told}<OrderParts w={w} o={o} parts={parts} here={here} returns={shop.returnRequests} /></div> : told}
    <Summary w={w} of={o} delivered by={parts && parts.length > 1 ? sellersOf(parts, t.sellerOther) : undefined}>{sellers.length > 0 && <p className="soft">{soldLine(w, sellers)}</p>}</Summary>
  </div>
}
