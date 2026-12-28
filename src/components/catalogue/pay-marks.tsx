import type { ReactNode } from "react"
import { isAbroad, waysToPay } from "@/lib/abroad"
import { market } from "@/lib/medusa"
import type { place } from "@/lib/page"
import type { PayMark } from "@/settings/signals"

const NAMES: Record<PayMark, string> = { visa: "Visa", mastercard: "Mastercard", mtn: "MTN MoMo", telecel: "Telecel Cash", airteltigo: "AirtelTigo Money" }

type Where = ReturnType<typeof place>
/** The names of the ways to pay in the visitor's country. Abroad only those that a basket there is really offered: none while nobody can pay there. */
async function waysHere({ shop, country, lang }: Where) {
  const m = isAbroad(shop, country) ? await market(shop, country).catch(() => null) : null
  const ways = !isAbroad(shop, country) ? shop.payments : m?.canPay ? waysToPay(shop, m.region.currency_code, country) : []
  return [...new Set(ways.flatMap((p) => p.label[lang] ?? []))]
}
/** Those names as a list, for the foot of a page. */
export async function PayNames({ w, className }: { w: Where; className?: string }) {
  const ways = await waysHere(w)
  return ways.length > 0 && <ul className={className}>{ways.map((x) => <li key={x}>{x}</li>)}</ul>
}
/** What people can pay with, as staff ticked it for the shop's own country. A shop that ticked nothing shows the names of its ways to pay, and so does every country abroad. */
export async function PayMarks({ w, label, title }: { w: Where; /** For a list with no heading of its own. */ label?: string; /** A heading, which goes when there is nothing to list. */ title?: ReactNode }) {
  const ways = await waysHere(w), marks = isAbroad(w.shop, w.country) ? [] : w.shop.signals.marks
  if (!ways.length) return null
  const list = <ul className="paymarks" aria-label={label}>{marks.length ? marks.map((m) => <li key={m} className={m}>{m === "mastercard" ? <><i aria-hidden /><span>{NAMES[m]}</span></> : NAMES[m]}</li>) : ways.map((x) => <li key={x}>{x}</li>)}</ul>
  return title ? <section className="atlas-side pays" aria-labelledby="pays"><h2 id="pays">{title}</h2>{list}</section> : list
}
