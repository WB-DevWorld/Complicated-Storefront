import { Email } from "@/components/email"
import type { Metadata } from "next"
import { word } from "@/auth/parts"
import { BuyAgain } from "@/components/again"
import { Summary } from "@/components/checkout"
import { HelpWithOrder } from "@/components/help"
import { ReturnLink } from "@/components/returns"
import { followedOrder } from "@/lib/medusa"
import { openOrder, stillOpen } from "@/lib/order-link"
import { type Params, where } from "@/lib/page"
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
export default async function Follow({ params }: { params: Promise<{ storefront: string; country: string; lang: string; link: string }> }) {
  const w = await where(params), { shop, lang, t } = w
  const { phone, email } = shop.brand
  const contact = (phone || email) && <p>{t.mailAsk} {phone && <a href={`tel:${phone}`}>{phone}</a>} {email && <Email to={email} />}</p>
  const { link } = await params, id = openOrder(shop, link), o = id ? await followedOrder(shop, id) : null
  if (!o || !stillOpen(o.created_at)) return <div className="panel"><h1>{t.linkEnded}</h1><p>{t.linkEndedBody}</p>{contact}</div>
  const pay = word(t, "pay", o.payment_status)
  // "Not sent yet" is left out: nobody tells the shop yet when an order leaves, so it could be untrue.
  const ship = o.fulfillment_status !== "not_fulfilled" && word(t, "ship", o.fulfillment_status)
  const sellers = await soldBy(shop, o)
  return <div className="till">
    <div className="panel"><h1>{t.orderNo} {o.display_id}</h1>
      <p>{t.placedOn} {new Date(o.created_at).toLocaleDateString(lang, { dateStyle: "long", timeZone: "UTC" })}</p>
      {pay && <p>{t.payment}: <strong>{pay}</strong></p>}{ship && <p>{t.status}: <strong>{ship}</strong></p>}
      <p className="soft">{t.linkPrivate}</p>{contact}<BuyAgain w={w} items={o.items} /><ReturnLink w={w} o={o} here={`${w.path}/order/${link}`} /><HelpWithOrder w={w} o={o} /></div>
    <Summary w={w} of={o} delivered>{sellers.length > 0 && <p className="soft">{soldLine(w, sellers)}</p>}</Summary>
  </div>
}
