import Link from "next/link"
import { claimOrder, NoAnswer, order, type PastOrder, Refused } from "@/lib/medusa"
import { sealOrder, stillOpen } from "@/lib/order-link"
import { goTo, type place } from "@/lib/page"
import { read } from "@/lib/session"
import { hasCustomers, hasOrder, NoCustomer, orderNote, strangerTo } from "./customer"
import type { Person } from "./kit/index.mjs"
import { Stranger } from "./parts"
import { session, signInPath } from "./session"

type Where = ReturnType<typeof place>

/**
 * A guest's order in the account they make later. An account shows an order's address and phone
 * number, which its private link hides, so having the link is not enough. Either this browser made the
 * order a moment ago, or the person's confirmed email is the order's and they know its phone number:
 * a mistyped email at the checkout sends the link to a stranger. Medusa checks the time and the email again.
 */
export const keepsOrders = (shop: Where["shop"]) => shop.keepOrders && hasCustomers(shop)

/** Medusa takes 60 minutes. A little less, so that a page never offers what is refused when the button is pressed. */
const MOMENT = 55 * 60_000
const justMade = (at: string | undefined, now = Date.now()) => now - Date.parse(at ?? "") < MOMENT
const ownBrowser = async (w: Where, o: { id: string; created_at?: string }) => justMade(o.created_at) && (await read(w.shop, "order", w.country)) === o.id
/** The last nine digits, so that +233 20… and 020… are one number. */
const digits = (phone: string | null | undefined) => (phone ?? "").replace(/\D/g, "").slice(-9)
export const samePhone = (a: string | null | undefined, b: string | null | undefined) => digits(a).length === 9 && digits(a) === digits(b)

/** On the page of a guest's order: an invitation, a button, or the way to the order in the account. Never a reason to lose the page. */
export async function KeepOrder({ w, o, refused }: { w: Where; o: { id: string; created_at?: string }; /** The last try was refused. */ refused?: boolean }) {
  const { shop, t, path } = w
  if (!keepsOrders(shop)) return null
  const link = sealOrder(shop, o.id), here = `${path}/order/${link}`, s = await session(shop)
  if (s.state === "unavailable") return null
  const own = await ownBrowser(w, o)
  if (s.state !== "active") return <section className="again me-keep"><h2>{t.keepOrderTitle}</h2><p>{own ? t.keepOrderWhy : t.keepOrderEmail}</p>
    <p className="row"><a className="button quiet" href={signInPath(w, here, true)}>{t.createAccount}</a><a href={signInPath(w, here)}>{t.signIn}</a></p></section>
  try {
    if (await hasOrder(shop, s.person, o.id)) return <section className="again me-keep"><h2>{t.keepOrderHas}</h2><p><Link className="button quiet" href={`${path}/account/orders/${o.id}`} prefetch={false}>{t.keepOrderSee}</Link></p></section>
    const stranger = await strangerTo(shop, s.person)
    if (stranger) return <Stranger w={w} why={stranger} person={s.person} to={here} />
  } catch (error) {
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    return null
  }
  return <section className="again me-keep"><h2>{t.keepOrderTitle}</h2>
    {refused && <p className="notice" role="alert">{t.keepOrderNo}</p>}
    <form method="post" action={`${path}/order/keep`}><input type="hidden" name="link" value={link} />
      {own ? <p>{t.keepOrderNow}</p> : <><p>{t.keepOrderPhone}</p><label>{t.phone}<input name="phone" type="tel" autoComplete="tel" required maxLength={40} /></label></>}
      <button>{t.keepOrderGo}</button></form></section>
}

/** What the button does. Every refusal reads the same, so that nobody learns whose order it is. */
export async function keepOrder(w: Where, person: Person, id: string, link: string, phone: string): Promise<Response> {
  const { shop, url } = w, back = `${url}/order/${link}`
  try {
    const o = await order(shop, id) as PastOrder | null
    const own = o && (await ownBrowser(w, o)), email = person.emailVerified ? person.email ?? undefined : undefined
    const proved = own || (o && stillOpen(o.created_at) && email && email.toLowerCase() === o.email?.toLowerCase() && samePhone(phone, o.shipping_address?.phone))
    if (!o || !proved) return goTo(`${back}?keep=no`)
    await claimOrder(shop, await orderNote(shop, person, id, own ? undefined : email))
  } catch (error) {
    // Their email isn't confirmed, or has another account: the account page says which, and what to do.
    if (error instanceof NoCustomer) return goTo(`${url}/account/orders`)
    if (error instanceof Refused && error.status === 404) return goTo(`${back}?keep=no`)
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    return goTo(`${back}?keep=later`)
  }
  console.log(JSON.stringify({ event: "order_kept", storefront: shop.id }))
  return goTo(`${url}/account/orders/${id}`)
}
