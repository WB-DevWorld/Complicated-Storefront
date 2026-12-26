import Link from "next/link"
import type { ReactNode } from "react"
import { Icon } from "@/components/icons"
import { InView } from "@/components/in-view"
import { LinePicture } from "@/components/checkout"
import { pickedUp, readyToCollect } from "@/lib/delivery"
import type { PastOrder } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { hasCustomers } from "./customer"
import { progress, word } from "./parts"
import { tradeForm } from "./trade-request"

type Where = ReturnType<typeof place>

/** The pages of an account, with the same menu beside each: above the page on a phone, at its side on a wide screen. */
export function Area({ w, title, at, children }: { w: Where; title: ReactNode; /** The menu's entry that this page belongs to. */ at: "" | "/orders" | "/addresses" | "/trade"; children: ReactNode }) {
  const { shop, t, path } = w, own = hasCustomers(shop)
  const entries = [["", t.overview, "person"], ...(own ? [["/orders", t.yourOrders, "bulk"], ["/addresses", t.yourAddresses, "place"]] as const : []), ...(tradeForm(w) ? [["/trade", t.tradeTitle, "payment"]] as const : [])] as const
  return <>
    <h1>{title}</h1>
    <div className="me">
      <nav aria-label={t.accountMenu}><InView /><ul>
        {entries.map(([to, name, icon]) => <li key={to}><Link href={`${path}/account${to}`} prefetch={false} aria-current={to === at ? "true" : undefined}><Icon name={icon} />{name}</Link></li>)}
        <li><Link href={`${path}/saved`} prefetch={false}><Icon name="heart" />{t.saved}</Link></li>
        {shop.access?.showsOthers && <li><Link href={`${path}/shops`} prefetch={false}><Icon name="grid" />{t.otherShops}</Link></li>}
      </ul></nav>
      <div className="me-part">{children}</div>
    </div>
  </>
}

/** How far an order is, by what Medusa says of its parcels. Nothing for a cancelled order, or a word we don't know. */
const REACHED: Record<string, number> = { not_fulfilled: 0, partially_fulfilled: 1, fulfilled: 1, partially_shipped: 2, shipped: 2, partially_delivered: 2, delivered: 3 }
export function Steps({ w: { t }, o }: { w: Where; o: Pick<PastOrder, "fulfillment_status" | "payment_status"> & Partial<Pick<PastOrder, "shipping_methods" | "fulfillments">> }) {
  const now = REACHED[o.fulfillment_status ?? ""]
  if (now === undefined || o.payment_status === "canceled") return null
  // Goods that are picked up are never on their way, and ready only when staff said so.
  const pick = pickedUp(o), steps = pick ? [t.stepPlaced, t.pick_fulfilled, t.pick_delivered] : [t.stepPlaced, t.stepPacked, t.stepSent, t.stepDone]
  const at = !pick ? now : o.fulfillment_status === "delivered" ? 2 : now > 1 || readyToCollect(o) ? 1 : 0
  return <ol className="me-way-of">{steps.map((name, i) => <li key={name} data-done={i <= at || undefined} aria-current={i === at ? "step" : undefined}>{name}{i === at && <span className="unseen"> ({t.stepNow})</span>}</li>)}</ol>
}
/** What the payment and the parcels are at, in a word each. */
export function Marks({ w: { t }, o, owing }: { w: Where; o: Pick<PastOrder, "fulfillment_status" | "payment_status"> & Partial<Pick<PastOrder, "shipping_methods" | "fulfillments">>; /** The money is sent by hand, and staff haven't confirmed it. */ owing?: boolean }) {
  const pay = owing && o.payment_status === "authorized" ? t.momoUnpaid : word(t, "pay", o.payment_status), ship = progress(t, o)
  const kind = (code: string | undefined) => (/captured|delivered$/.test(code ?? "") ? "me-good" : /cancel|not_paid/.test(code ?? "") ? "me-bad" : undefined)
  return <span className="me-marks">{pay && <span className={kind(o.payment_status)}><span className="unseen">{t.payment}: </span>{pay}</span>}{ship && ship !== pay && <span className={kind(o.fulfillment_status)}><span className="unseen">{t.status}: </span>{ship}</span>}</span>
}
export const dayOf = (at: string, lang: string, dateStyle: "medium" | "long" = "medium") => new Date(at).toLocaleDateString(lang, { dateStyle, timeZone: "UTC" })

const PICTURES = 4
/** One order in a list: when, how much, what is in it and how far it is. */
export function OrderCard({ w, o, steps, Heading = "h2" }: { w: Where; o: PastOrder; /** With its way to the customer drawn out. */ steps?: boolean; Heading?: "h2" | "h3" }) {
  const { t, lang, path } = w, more = o.items.length - PICTURES
  return <article className="panel me-ordered">
    <header><Heading><Link href={`${path}/account/orders/${o.id}`} prefetch={false}>{t.orderNo} {o.display_id}</Link></Heading><Marks w={w} o={o} /></header>
    <p className="soft">{t.placedOn} {dayOf(o.created_at, lang)}</p>
    {steps && <Steps w={w} o={o} />}
    <div className="me-what">
      <span className="me-pics">{o.items.slice(0, PICTURES).map((i) => <LinePicture key={i.id} w={w} line={i} sizes="4rem" />)}{more > 0 && <span className="me-rest">+{more}<span className="unseen"> {t.moreGoods}</span></span>}</span>
      <span className="me-names">{o.items.slice(0, 2).map((i) => `${i.quantity} × ${i.product_title}`).join(", ")}{o.items.length > 2 && ` +${o.items.length - 2}`}</span>
      <strong className="price">{money(o.total, o.currency_code, lang)}</strong>
    </div>
  </article>
}
