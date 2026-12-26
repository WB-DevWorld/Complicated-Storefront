import { Email } from "@/components/email"
import type { Metadata } from "next"
import Link from "next/link"
import { KeepOrder } from "@/auth/keep-order"
import { word } from "@/auth/parts"
import { BuyAgain } from "@/components/again"
import { Summary } from "@/components/checkout"
import { ReturnLink } from "@/components/returns"
import { followedOrder, order } from "@/lib/medusa"
import { unpaidMomo } from "@/lib/momo"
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
  if (!o || !stillOpen(o.created_at)) return <div className="panel"><h1>{t.linkEnded}</h1><p>{t.linkEndedBody}</p>{contact}</div>
  // Only for an order that isn't paid is Medusa asked for the email, which opens its Mobile Money. The page never shows it.
  const whole = /^(authorized|canceled)$/.test(o.payment_status ?? "") ? await order(shop, o.id) : null, momo = whole && (await unpaidMomo(shop, whole))
  const pay = momo && o.payment_status === "authorized" ? t.momoUnpaid : word(t, "pay", o.payment_status)
  // "Not sent yet" is left out: nobody tells the shop yet when an order leaves, so it could be untrue.
  const ship = o.fulfillment_status !== "not_fulfilled" && word(t, "ship", o.fulfillment_status)
  const sellers = await soldBy(shop, o), keep = one((await searchParams).keep)
  return <div className="till">
    <div className="panel">{keep === "later" && <p className="notice" role="alert">{t.keepOrderLater}</p>}<h1>{t.orderNo} {o.display_id}</h1>
      <p>{t.placedOn} {new Date(o.created_at).toLocaleDateString(lang, { dateStyle: "long", timeZone: "UTC" })}</p>
      {pay && <p>{t.payment}: <strong>{pay}</strong></p>}{momo && <p><Link className={o.payment_status === "canceled" ? undefined : "button"} href={`${w.path}/order/${link}/pay`} prefetch={false}>{o.payment_status === "canceled" ? t.momoEnded : t.momoOpen}</Link></p>}{ship && ship !== pay && <p>{t.status}: <strong>{ship}</strong></p>}
      <p className="soft">{t.linkPrivate}</p>{contact}<KeepOrder w={w} o={o} refused={keep === "no"} /><BuyAgain w={w} items={o.items} />{!momo && <ReturnLink w={w} o={o} here={`${w.path}/order/${link}`} />}</div>
    <Summary w={w} of={o} delivered>{sellers.length > 0 && <p className="soft">{soldLine(w, sellers)}</p>}</Summary>
  </div>
}
