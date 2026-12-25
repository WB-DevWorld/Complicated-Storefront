import type { place } from "@/lib/page"
import type { PayMark } from "@/settings/signals"

const NAMES: Record<PayMark, string> = { visa: "Visa", mastercard: "Mastercard", mtn: "MTN MoMo", telecel: "Telecel Cash", airteltigo: "AirtelTigo Money" }

/** What people can pay with, as staff ticked it. A shop that ticked nothing shows the names of its ways to pay. */
export function PayMarks({ w: { shop, lang }, label }: { w: ReturnType<typeof place>; /** For a list with no heading of its own. */ label?: string }) {
  const { marks } = shop.signals, ways = [...new Set(shop.payments.flatMap((p) => p.label[lang] ?? []))]
  if (!shop.payments.length) return null
  return <ul className="paymarks" aria-label={label}>{marks.length ? marks.map((m) => <li key={m} className={m}>{m === "mastercard" ? <><i aria-hidden /><span>{NAMES[m]}</span></> : NAMES[m]}</li>) : ways.map((x) => <li key={x}>{x}</li>)}</ul>
}
