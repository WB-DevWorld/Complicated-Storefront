import { notFound } from "next/navigation"
import { APIError } from "payload"
import type { ReactNode } from "react"
import { goodsOn } from "../../../goods"
import { moneyOn } from "../../../money"
import { NotReached } from "../../../part"
import { accountsOn } from "../../../receiving"
import { ownOn } from "../../../selling-offers"
import { soldOn } from "../../../sold"

/** What these pages share. */
export const Box = ({ title, tone, children }: { title: string; tone?: "bad" | "part"; children: ReactNode }) => <section className="box" data-tone={tone}><h2>{title}</h2>{children}</section>
export const SignIn = ({ state, to }: { state: "signed-out" | "unavailable"; to: string }) => <section className="box"><h1>Businesses and their people</h1>
  {state === "unavailable" ? <p role="alert" className="desk-bad">We can’t check your sign-in right now. Please load this page again in a minute.</p>
    : <><p>Sign in to see where you work and, if that is yours to decide, who works there with you.</p><span className="people-do"><a className="btn" href={`/auth/sign-in?returnTo=${to}`}>Sign in with AccessLobby</a></span></>}</section>
/** A back end that doesn't answer is said in words, instead of a page that looks empty. */
export async function reached(work: () => Promise<ReactNode>) {
  try { return await work() } catch (error) {
    if (!(error instanceof NotReached)) throw error
    return <p role="alert" className="desk-bad">{error.message}</p>
  }
}
/** Somebody else's page looks the same as one that doesn't exist. */
export function missing(error: unknown): never {
  if (error instanceof APIError && error.status === 404) notFound()
  throw error
}
/** Only a seller's place has disputes. A store's staff find them under Sellers. */
const disputesOn = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("sellers")
/** The other pages about a store or a place, for whoever may see them. */
export function Ways({ id, may }: { id: string; may: (right: string) => boolean }) {
  const list = [ownOn() && id.startsWith("sto_") && (may("offers.see") || may("offers.edit")) && ["products", "Products"], soldOn() && may("orders.see") && ["orders", "Orders"], goodsOn() && may("reports.see") && ["sells", "What sells"], moneyOn() && may("money.see") && ["money", "Money"],
    accountsOn() && id.startsWith("plc_") && may("account.see") && ["account", "Where your money goes"],
    disputesOn() && id.startsWith("plc_") && may("seller.disputes") && ["disputes", "Disputes"]].filter((x) => x !== false)
  return list.length > 0 && <p className="people-do">{list.map(([to, name]) => <a key={to} href={`/business/${id}/${to}`}>{name}</a>)}</p>
}
