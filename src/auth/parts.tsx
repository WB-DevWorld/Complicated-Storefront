import Link from "next/link"
import type { ReactNode } from "react"
import { signInOf } from "@/lib/door"
import type { place } from "@/lib/page"
import type { OrganizationState } from "./kit/index.mjs"
import { NoCustomer, type Stranger } from "./customer"
import type { Person } from "./kit/index.mjs"
import { dateName } from "@/lib/arrives"
import { collectBy, pickedUp, readyToCollect } from "@/lib/delivery"
import { fill } from "@/text/seo"
import { signInPath } from "./session"
import { Icon } from "@/components/icons"
import { Email, WithEmail } from "@/components/email"

type Where = ReturnType<typeof place>
type Words = Where["t"]

/** A word that depends on a code from another system. A code we don't know shows nothing. */
export const word = (t: Words, group: "p" | "pay" | "ship" | "pick" | "role", code: string | undefined) => {
  const key = `${group}_${code}`
  return key in t ? t[key as keyof Words] : undefined
}
/** How far the goods are. Somebody who picks them up reads what they can do. "Not sent yet" is left out: nobody tells the shop at once when an order leaves, so it could be untrue. */
export const progress = (t: Words, o: Parameters<typeof readyToCollect>[0]) =>
  o.fulfillment_status === "not_fulfilled" ? undefined : (pickedUp(o) && (o.fulfillment_status !== "fulfilled" || readyToCollect(o)) ? word(t, "pick", o.fulfillment_status) : undefined) ?? word(t, "ship", o.fulfillment_status)
/** Until when somebody can come for an order that is ready. Nothing when nobody said a day. */
export function CollectBy({ w: { t, lang }, o }: { w: Pick<Where, "t" | "lang">; o: Parameters<typeof collectBy>[0] }) {
  const day = collectBy(o)
  return day && <p>{fill(t.collectBy, { day: dateName(day, lang) })}</p>
}
export function CantCheck({ w, path }: { w: Where; path: string }) {
  return <div className="panel" role="alert"><h1>{w.t.cantCheck}</h1><p>{w.t.cantCheckBody}</p><p><a className="button" href={path}>{w.t.checkAgain}</a></p></div>
}

/** The page's own content, or the reason why this person has no customer record. */
export async function customerPart<T>(w: Where, work: () => Promise<T>, show: (found: T) => ReactNode): Promise<ReactNode> {
  let found: T
  try { found = await work() } catch (error) {
    if (!(error instanceof NoCustomer)) throw error
    if (error.reason !== "email" && error.reason !== "taken") return <Stranger w={w} why={error.reason} />
    const { phone, email } = w.shop.brand
    return error.reason === "email"
      ? <div className="panel"><h2>{w.t.verifyEmail}</h2><p>{w.t.verifyEmailBody}</p><p><a className="button" href={`${signInOf(w.shop)!.website}/verify-email`}>{w.t.verifyEmailGo}</a></p></div>
      : <div className="panel"><h2>{w.t.emailTaken}</h2><p>{w.t.emailTakenBody}</p>{(phone || email) && <p>{phone && <a href={`tel:${phone}`}>{phone}</a>} {email && <Email to={email} />}</p>}</div>
  }
  return show(found)
}

/**
 * For somebody who is signed in, and not a customer of this shop. Being signed in at AccessLobby
 * gives no place here: the shop decides whether they may have one, and they decide whether they want it.
 */
export function Stranger({ w, why, person, to = `${w.path}/account` }: { w: Where; why: Stranger; person?: Person; to?: string }) {
  const { t, shop, path } = w
  if (why !== "join") return <div className="panel"><h2>{t.ownSignIn}</h2><p>{t.ownSignInBody}</p><p><a className="button" href={signInPath(w, to, false, true)}>{t.ownSignInGo}</a></p></div>
  return <form className="panel" method="post" action={`${path}/account/join`}>
    <h2>{t.joinTitle} {shop.name}?</h2>
    {person && <p>{t.joinAs}{person.name && <> <strong>{person.name}</strong></>}{person.email && <> <span className="soft"><WithEmail>{person.email}</WithEmail></span></>}</p>}
    <div className="me-agree">
      <div><h3>{t.joinKeeps}</h3><Points of={[t.joinKeep1, t.joinKeep2, t.joinKeep3]} icon="file" /></div>
      <div><h3>{t.joinPromises}</h3><Points of={[t.joinPromise1, t.joinPromise2, t.joinPromise3]} icon="quality" /></div>
    </div>
    <input type="hidden" name="returnTo" value={to} />
    <p className="row"><button>{t.joinYes}</button><Link href={path} prefetch={false}>{t.joinNo}</Link></p>
    <p className="soft">{t.joinNote}</p>
  </form>
}

/** The business the person chose to share. It gives no price and no right by itself. */
export function Business({ w, organization: o }: { w: Where; organization: OrganizationState }) {
  const { t } = w
  const choose = (label: string) => "chooseUrl" in o && <p><a href={o.chooseUrl}>{label}</a></p>
  return <section className="panel"><h2>{t.business}</h2>
    {o.state === "chosen" ? <><p>{t.buyingFor} <strong>{o.name}</strong> <span className="soft">{word(t, "role", o.role)}</span></p>{o.status !== "active" && <p className="notice">{t.businessPaused}</p>}{choose(t.businessChange)}</>
      : o.state === "unavailable" ? <p>{t.businessUnknown}</p>
      : <><p>{o.state === "ended" ? t.businessEnded : t.businessNone}</p>{choose(t.businessChoose)}</>}
  </section>
}
/** The way to orders made in the shop customers used before this one. They are never moved or matched by email. */
export function EarlierOrders({ w }: { w: Where }) {
  const { t, shop: { earlierShop: old } } = w
  return old && <section className="panel"><h2>{t.earlierOrders}</h2>
    <p>{t.earlierOrdersBody}</p>
    <p className="row"><a href={old.account}>{t.earlierOrdersGo}</a>{old.track && <a href={old.track}>{t.earlierTrack}</a>}</p>
  </section>
}
export const Points = ({ of, icon }: { of: string[]; icon: Parameters<typeof Icon>[0]["name"] }) => <ul className="me-points">{of.map((x) => <li key={x}><Icon name={icon} />{x}</li>)}</ul>
export const Back = ({ href, children }: { href: string; children: ReactNode }) => <p><Link href={href} prefetch={false}>{children}</Link></p>
