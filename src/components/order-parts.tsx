import Link from "next/link"
import { dateName } from "@/lib/arrives"
import { kindOf, type PastOrder } from "@/lib/medusa"
import { fromMinor, money } from "@/lib/money"
import type { Part } from "@/lib/order-parts"
import type { place } from "@/lib/page"
import { fill } from "@/text/seo"
import { LinePicture } from "./checkout"

type Where = ReturnType<typeof place>
const day = (at: string, lang: Where["lang"]) => dateName(at.slice(0, 10), lang)

/** How far one seller's part is, in a word. Goods that are picked up are never on their way. */
export function partWord(t: Where["t"], p: Part) {
  const pick = /^pick up\b/i.test(p.known?.deliveryBy ?? "")
  if (p.state === "ready" && p.known?.parcels.length) return t.part_some
  if (pick && p.state === "sent") return t.part_collect
  if (pick && (p.state === "delivered" || p.state === "closed")) return t.part_collected
  return p.state && t[`part_${p.state}`]
}

/** An order seller by seller: whose goods, how far they are, each parcel, and what goes back. `here` is the order's own page, and `returns` whether this shop takes requests to send goods back. */
export function OrderParts({ w, o, parts, here, returns }: { w: Where; o: Pick<PastOrder, "currency_code">; parts: Part[]; here: string; returns: boolean }) {
  const { t, lang } = w
  return <section className="sellers"><h2>{t.partsTitle}</h2><p className="soft">{t.partsWhy}</p>{parts.map((p) => {
    const { seller, items, known } = p, name = (id: string) => { const i = items.find((x) => x.id === id); return i ? [i.product_title, kindOf(i)].filter(Boolean).join(", ") : "" }
    const goods = (lines: { line: string; pieces: number }[]) => lines.map((l) => `${l.pieces} × ${name(l.line)}`).join(", "), state = partWord(t, p)
    return <article className="panel" key={known?.id ?? seller ?? ""}>
      <header><h3>{seller ?? t.sellerOther}</h3>{state && <span><span className="unseen">{t.status}: </span>{state}</span>}</header>
      <ul>{items.map((i) => <li key={i.id}><LinePicture w={w} line={i} /><span>{i.quantity} × {i.product_title} {kindOf(i) && <span className="soft">{kindOf(i)}</span>}</span></li>)}</ul>
      {known?.deliveryBy && <p className="soft">{t.delivery}: {known.deliveryBy}</p>}
      {known && known.parcels.length > 0 && <ul className="parcels">{known.parcels.map((x, i) => <li key={i}><strong>{t.parcel} {known.parcels.length > 1 && i + 1}</strong> {goods(x.lines)}
        <span className="soft">{x.state === "delivered" ? partWord(t, { ...p, state: "delivered" }) : partWord(t, { ...p, state: "sent" })}, {day(x.at, lang)}{x.carrier && `. ${t.parcelBy} ${x.carrier}`}{x.tracking && `. ${t.parcelNumber} ${x.tracking}`}</span></li>)}</ul>}
      {known?.returns.map((r) => <div className="came-back" key={r.id}><p><strong>{goods(r.lines)}</strong><br />{t[`back_${r.state}`]}</p>{r.answer && <p>{t.backAnswer} {r.answer}</p>}</div>)}
      {known && known.refunded > 0 && <p>{t.partRefunded} <strong className="price">{money(fromMinor(known.refunded, o.currency_code), o.currency_code, lang)}</strong></p>}
      {returns && known?.returnable && <p className="row"><Link className="button quiet" href={`${here}/return?part=${known.id}`} prefetch={false}>{t.returnGo}</Link>{known.returnUntil && <span className="soft">{fill(t.backUntil, { day: day(known.returnUntil, lang) })}</span>}</p>}
    </article>
  })}</section>
}
