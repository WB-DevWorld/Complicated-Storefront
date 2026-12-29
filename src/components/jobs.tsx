import Link from "next/link"
import { Once } from "@/components/catalogue/once"
import type { Offer, Row } from "@/commerce/job-list"
import { type Box, type Fault, holds, type Room, roughly } from "@/commerce/job-amounts"
import type { Language, Storefront } from "@/lib/config"
import { kindOf } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { productWords } from "@/seo/words"
import type { Job } from "@/settings/jobs"
import { fill } from "@/text/seo"
import { jobsText } from "@/text/jobs"
import { picturesOf } from "@/media/pictures"
import { Picture } from "@/media/picture"
import { Pending } from "./pending"

type W = ReturnType<typeof place>
/** The language's own words, or the shop's usual language's. */
export const said = (shop: Storefront, words: Partial<Record<Language, string>>, lang: Language) => words[lang] ?? words[shop.defaultLanguage] ?? Object.values(words)[0]
export const jobTail = (job: Pick<Job, "name">) => `/jobs/${job.name}`

/** What the page's address says besides the sizes: which offers were chosen, and what was taken off or put on the list. */
export type Picked = { use: Map<string, string>; without: Set<string>; with: Set<string> }
export type Typed = Partial<Record<Box | "ceiling", string>>
const BOXES = ["length", "width", "height", "area", "doors", "windows", "coats", "ceiling"] as const

export function readAddress(job: Job, s: Record<string, string | undefined>): { typed: Typed; picked: Picked } {
  const names = new Set(job.parts.map((p) => p.name)), list = (v: string | undefined) => new Set((v ?? "").split(",").filter((x) => names.has(x)))
  return {
    typed: Object.fromEntries(BOXES.flatMap((k) => (s[k] === undefined ? [] : [[k, s[k]!.slice(0, 20)]]))),
    picked: { use: new Map(job.parts.flatMap((p) => { const v = s[`use.${p.name}`]; return v ? [[p.name, v.slice(0, 300)] as const] : [] })), without: list(s.without), with: list(s.with) },
  }
}
const pairs = ({ use, without, with: extra }: Picked): [string, string][] => [
  ...[...use].map(([k, v]) => [`use.${k}`, v] as [string, string]), ...(without.size ? [["without", [...without].join(",")] as [string, string]] : []), ...(extra.size ? [["with", [...extra].join(",")] as [string, string]] : []),
]
export const inList = (job: Job, picked: Picked) => (name: string) => (job.parts.find((p) => p.name === name)?.usual ? !picked.without.has(name) : picked.with.has(name))

export function JobForm({ w, job, typed, picked, faults, done }: { w: W; job: Job; typed: Typed; picked: Picked; faults: Partial<Record<Box, Fault>>; done: boolean }) {
  const t = jobsText(w.lang), asks = (x: Job["asks"][number]) => job.asks.includes(x), walls = asks("walls"), bad = Object.keys(faults).length > 0
  const box = (name: Box, label: string, o: { usual?: string; help?: string; whole?: boolean } = {}) => {
    const fault = faults[name], told = [fault && `${name}-fault`, o.help && `${name}-help`].filter(Boolean).join(" ") || undefined
    return <div className="box"><label htmlFor={name}>{label}</label>
      <input id={name} name={name} inputMode={o.whole ? "numeric" : "decimal"} autoComplete="off" maxLength={12} defaultValue={typed[name] ?? o.usual} aria-invalid={fault ? true : undefined} aria-describedby={told} />
      {fault && <span className="wrong" id={`${name}-fault`}>{t[`f_${fault}`]}</span>}
      {o.help && <span className="soft" id={`${name}-help`}>{o.help}</span>}</div>
  }
  return <form className="panel measure" action={`${w.path}${jobTail(job)}#list`}>
    <h2>{t.sizes}</h2>
    {bad && <p className="notice" role="alert">{t.check}</p>}
    <p className="soft">{t.inMetres}</p>
    <div className="boxes">{box("length", t.length)}{box("width", t.width)}{walls && box("height", t.height)}</div>
    {box("area", walls ? t.area : t.areaFloor, { help: walls && asks("openings") ? t.areaHelp : undefined })}
    <div className="boxes">
      {walls && asks("openings") && <>{box("doors", t.doors, { usual: "1", whole: true })}{box("windows", t.windows, { usual: "1", whole: true })}</>}
      {asks("coats") && box("coats", t.coats, { usual: String(job.coats.usual), whole: true, help: fill(t.most, { n: String(job.coats.most) }) })}
    </div>
    {asks("ceiling") && <label className="radio"><input type="checkbox" name="ceiling" value="1" defaultChecked={typed.ceiling === "1"} /><span>{t.ceiling}</span></label>}
    {pairs(picked).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
    <button className={done ? "quiet" : undefined}>{done ? t.again : t.count}</button>
  </form>
}

/** What a job takes, before anybody typed a size: worth reading, and what a search engine finds. */
export function JobParts({ w, job }: { w: W; job: Job }) {
  const t = jobsText(w.lang)
  return <section className="panel"><h2>{t.takes}</h2><ul className="takes">{job.parts.map((p) => { const note = said(w.shop, p.note, w.lang)
    return <li key={p.name}><strong>{said(w.shop, p.title, w.lang)}</strong>{!p.usual && <> ({t.extra})</>}{note && <div className="soft">{note}</div>}</li> })}</ul></section>
}

export function JobList({ w, job, rows, room, typed, picked, currency, canPay }: { w: W; job: Job; rows: Row[]; room: Room; typed: Typed; picked: Picked; currency: string; canPay: boolean }) {
  const { shop, lang } = w, t = jobsText(lang), number = (n: number) => n.toLocaleString(lang, { maximumFractionDigits: 1 }), cost = (n: number) => money(n, currency, lang)
  const m2 = (n: number) => number(n >= 10 ? Math.round(n) : Math.round(n * 10) / 10), isIn = inList(job, picked)
  const unit = (n: number, u: string) => (u === "L" ? (n < 2 ? t.litre : t.litres) : u)
  /** This page with something changed. */
  const at = (change: (p: Picked) => void) => {
    const next: Picked = { use: new Map(picked.use), without: new Set(picked.without), with: new Set(picked.with) }; change(next)
    return `${w.path}${jobTail(job)}?${new URLSearchParams([...Object.entries(typed) as [string, string][], ...pairs(next)])}`
  }
  const toggle = (name: string) => at((p) => { const set = job.parts.find((x) => x.name === name)!.usual ? p.without : p.with; if (!set.delete(name)) set.add(name) })
  const named = (o: Offer) => [productWords(o.p, w.country, lang).title, o.kind].filter(Boolean).join(", ")
  const picture = (o: Offer) => picturesOf(o.p, o.lines[0]?.v, shop)[0]
  /** "2 × 20L + 1 × 4L". A product that comes in one kind only often has an empty name for it, such as "Default". */
  const packs = (o: Offer) => o.lines.map(({ v, count }) => {
    const kind = kindOf({ product_title: o.p.title, variant_title: v.title }), tells = o.p.variants.length > 1 || (o.need.unit !== "piece" && holds(kind, o.need.unit))
    return kind && tells ? `${count} × ${kind}` : `${w.t.quantity}${lang === "fr" ? " " : ""}: ${count}`
  }).join(" + ")
  const why = ({ need, gives }: Offer) => {
    if (need.unit === "piece" || need.area === undefined) return null
    const n = roughly(need.amount), values = { amount: `${number(n)} ${unit(n, need.unit)}`, area: m2(need.area), coats: need.coats === 1 ? t.coat : fill(t.manyCoats, { n: String(need.coats) }) }
    const from = need.unit === "m²" ? (need.by === "product" ? t.sayspack : null) : t[`${need.by === "product" ? "says" : "took"}${need.unit as "L" | "kg"}`]
    // Tiles and other goods for one layer have no coats to speak of.
    return [fill(need.coats === 1 && need.unit !== "L" ? t.forAreaOnce : t.forArea, values), fill(t.holds, { n: number(gives), unit: unit(gives, need.unit) }), from && fill(from, { n: number(need.covers!) })].filter(Boolean).join(" ")
  }
  const bought = rows.flatMap((r) => (r.chosen && isIn(r.part.name) ? [r.chosen] : [])), total = bought.reduce((n, o) => n + o.cost, 0), lines = bought.flatMap((o) => o.lines)
  return <section id="list" className="joblist" aria-labelledby="list-name">
    <h2 id="list-name">{t.list}</h2><p className="soft">{t.start}</p>
    <ul>{rows.map(({ part, offers, chosen, missing, see, changed }) => {
      const title = said(shop, part.title, lang), note = said(shop, part.note, lang), on = isIn(part.name)
      return <li key={part.name} className="panel" data-off={!on || !chosen || undefined}>
        <h3>{title}</h3>
        {!chosen ? <p><strong>{t[`m_${missing ?? "none"}`]}</strong>{see && <> <Link href={`${w.path}/products/${encodeURIComponent(see.handle)}`} prefetch={false}>{fill(t.see, { product: productWords(see, w.country, lang).title })}</Link></>}</p> : <>
          {on ? <div className="what">
            {picture(chosen) && <Picture picture={picture(chosen)} alt="" sizes="72px" />}
            <div><Link href={`${w.path}/products/${encodeURIComponent(chosen.p.handle)}?v=${encodeURIComponent(chosen.lines[0]!.v.id)}`} prefetch={false}>{named(chosen)}</Link>
              <div>{packs(chosen)} <span className="soft">· {w.t.inStock}</span></div></div>
            <strong className="price">{cost(chosen.cost)}</strong>
          </div> : <p className="soft">{t.off}</p>}
          {on && changed && <p className="wrong">{t.changed}</p>}
          {on && why(chosen) && <p className="soft">{why(chosen)}</p>}
          {note && <p className="soft">{note}</p>}
          <Link key="toggle" className="button quiet" href={toggle(part.name)} prefetch={false} scroll={false} rel="nofollow">{on ? t.remove : t.putBack}<span className="unseen">: {title}</span><Pending /></Link>
          {on && offers.length > 1 && <details><summary>{fill(t.another, { n: String(offers.length - 1) })}<span className="unseen">: {title}</span></summary>
            <ul>{offers.slice(0, SHOWN).concat(offers.indexOf(chosen) >= SHOWN ? [chosen] : []).map((o) => <li key={o.key}>
              <Link href={at((p) => p.use.set(part.name, o.key))} prefetch={false} scroll={false} rel="nofollow" aria-current={o === chosen || undefined}>{named(o)}<Pending /></Link>
              <span className="soft">{packs(o)}{o === chosen && `, ${t.chosen}`}</span><span className="price">{cost(o.cost)}</span></li>)}</ul></details>}
        </>}
      </li>
    })}</ul>
    <div className="panel sum-up">
      <p role="status">{lines.length ? <><span>{bought.length === 1 ? t.totalOne : fill(t.total, { n: String(bought.length) })}</span> <strong className="price">{cost(total)}</strong></> : t.nothing}</p>
      {lines.length > 0 && <p className="soft">{t.before}</p>}
      {lines.length > 0 && canPay && <Once method="post" action={`${w.path}/basket/add`}>
        {lines.map(({ v, count }, i) => <input key={i} type="hidden" name={`q.${v.id}`} value={count} />)}
        <button>{w.t.addAll}</button></Once>}
      {!canPay && <p>{w.t.noCheckout}</p>}
    </div>
    <div className="panel"><h3>{t.how}</h3><ul>
      {room.walls !== undefined && <li>{fill(t.walls, { n: m2(room.walls) })}{room.typed && ` ${t.typed}`}{(room.doors > 0 || room.windows > 0) && ` ${fill(t.less, { doors: `${number(job.assume.door)} m²`, windows: `${number(job.assume.window)} m²` })}`}</li>}
      {room.ceiling !== undefined && <li>{fill(t.ceilingArea, { n: m2(room.ceiling) })}</li>}
      {room.walls === undefined && room.floor !== undefined && <li>{fill(t.floorArea, { n: m2(room.floor) })}</li>}
      {job.assume.spare > 0 && <li>{fill(t.spare, { n: number(job.assume.spare) })}</li>}
      <li>{t.rough}</li></ul></div>
  </section>
}
/** So many offers are shown to choose from, the best first. */
const SHOWN = 8
