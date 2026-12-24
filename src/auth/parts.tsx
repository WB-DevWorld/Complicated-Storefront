import Link from "next/link"
import type { ReactNode } from "react"
import type { place } from "@/lib/page"
import type { OrganizationState } from "./kit/index.mjs"
import { NoCustomer } from "./customer"
import { Email } from "@/components/email"

type Where = ReturnType<typeof place>
type Words = Where["t"]

/** A word that depends on a code from another system. A code we don't know shows nothing. */
export const word = (t: Words, group: "p" | "pay" | "ship" | "role", code: string | undefined) => {
  const key = `${group}_${code}`
  return key in t ? t[key as keyof Words] : undefined
}
export function CantCheck({ w, path }: { w: Where; path: string }) {
  return <div className="panel" role="alert"><h1>{w.t.cantCheck}</h1><p>{w.t.cantCheckBody}</p><p><a className="button" href={path}>{w.t.checkAgain}</a></p></div>
}

/** The page's own content, or the reason why this person has no customer record. */
export async function customerPart<T>(w: Where, work: () => Promise<T>, show: (found: T) => ReactNode): Promise<ReactNode> {
  let found: T
  try { found = await work() } catch (error) {
    if (!(error instanceof NoCustomer)) throw error
    const { phone, email } = w.shop.brand
    return error.reason === "email"
      ? <div className="panel"><h2>{w.t.verifyEmail}</h2><p>{w.t.verifyEmailBody}</p><p><a className="button" href={`${w.shop.signIn!.website}/verify-email`}>{w.t.verifyEmailGo}</a></p></div>
      : <div className="panel"><h2>{w.t.emailTaken}</h2><p>{w.t.emailTakenBody}</p>{(phone || email) && <p>{phone && <a href={`tel:${phone}`}>{phone}</a>} {email && <Email to={email} />}</p>}</div>
  }
  return show(found)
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
export const Back = ({ href, children }: { href: string; children: ReactNode }) => <p><Link href={href} prefetch={false}>{children}</Link></p>
