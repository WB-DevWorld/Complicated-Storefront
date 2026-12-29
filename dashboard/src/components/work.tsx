import { DefaultTemplate } from "@payloadcms/next/templates"
import type { AdminViewServerProps } from "payload"
import { Glyph, type IconName } from "./icons"

/** What the dashboard's own pages share: the frame, choosing a shop, tiles, cards, tables and columns. The look is in look.css, under "The pages of work". */
export const n = (x: number) => x.toLocaleString("en")

export function Work({ props: { initPageResult: { req, permissions, visibleEntities, locale }, params, searchParams }, title, children }: { props: AdminViewServerProps; title: string; children: React.ReactNode }) {
  return <DefaultTemplate i18n={req.i18n} locale={locale} params={params} payload={req.payload} permissions={permissions} req={req} searchParams={searchParams} user={req.user ?? undefined} viewActions={req.payload.config.admin.components.actions} visibleEntities={visibleEntities}>
    <div className="gutter--left gutter--right work"><h1>{title}</h1>{children}</div></DefaultTemplate>
}

type Choice = { name: string; to: string; now: boolean }
/** One of a few, side by side. */
export const Pick = ({ label, list }: { label: string; list: Choice[] }) => <nav className="pick" aria-label={label}>{list.map((x) => <a key={x.to} href={x.to} aria-current={x.now ? "page" : undefined}>{x.name}</a>)}</nav>
const SIDE_BY_SIDE = 5
/** Which shop. Side by side while they fit, and a list to choose from after that. */
export function PickShop({ shops, now, page, more = {}, link }: { shops: { key: string; name: string }[]; now: string; page: string; /** What stays the same in the other shop. */ more?: Record<string, string>; link: (key: string) => string }) {
  if (shops.length < 2) return null
  if (shops.length <= SIDE_BY_SIDE) return <Pick label="Shop" list={shops.map((s) => ({ name: s.name, to: link(s.key), now: s.key === now }))} />
  return <form className="ask" action={page}>{Object.entries(more).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
    <label>Shop<select name="shop" defaultValue={now}>{shops.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</select></label><button>Show</button></form>
}

export type Tone = "on" | "part" | "off" | "bad"
export const Badge = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => <span className="desk-state" data-state={tone}>{children}</span>

export type Tile = { name: string; value: React.ReactNode; more?: React.ReactNode }
export const Tiles = ({ list }: { list: Tile[] }) => <dl className="tiles">{list.map((t) => <div key={t.name}><dt>{t.name}</dt><dd>{t.value}</dd>{t.more && <dd className="soft">{t.more}</dd>}</div>)}</dl>

export const Card = ({ title, icon, children }: { title: string; icon?: IconName; children: React.ReactNode}) => <section className={"panel"}><h2>{icon && <Glyph name={icon} />}{title}</h2>{children}</section>
/** Names and values, such as an order's address. Empty ones are left out. */
export const Facts = ({ list }: { list: [string, React.ReactNode][] }) => <dl className="facts">{list.filter(([, x]) => x !== null && x !== undefined && x !== "").map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>

/** `num`: a number, to the right. `label`: on a phone its name stands before it, because the value alone says too little. */
export type Column = { name: string; num?: boolean; label?: boolean }
/** On a phone each line becomes one entry: the first cell and the last on top, the others under them. */
export function Table({ columns, rows }: { columns: Column[]; rows: { key: string; cells: React.ReactNode[] }[] }) {
  return <div className="sheet"><table className="folds"><thead><tr>{columns.map((c) => <th key={c.name} scope="col" className={c.num ? "num" : undefined}>{c.name}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r.key}>{r.cells.map((c, i) => { const { name, num, label } = columns[i]!, more = { className: num ? "num" : undefined, "data-is": label ? name : undefined }; return i ? <td key={name} {...more}><span>{c}</span></td> : <th key={name} scope="row" {...more}><span>{c}</span></th> })}</tr>)}</tbody></table></div>
}

/** One number for each day or month, as columns. The same numbers stand in a table under it, so this may be skipped by a screen reader. */
export function Columns({ title, list }: { title: string; list: { name: string; value: number; said: string }[] }) {
  const most = Math.max(1, ...list.map((x) => x.value)), top = list.reduce((a, b) => (b.value > a.value ? b : a), list[0]!)
  return <figure className="columns"><figcaption><b>{title}</b>{top && top.value > 0 && <span className="soft">Most: {top.said}, {top.name}</span>}</figcaption>
    <div className="columns__plot" aria-hidden="true">{list.map((x, i) => <i key={x.name} data-say={`${x.name}: ${x.said}`} data-side={i > list.length * 0.7 ? "left" : i < list.length * 0.3 ? "right" : undefined}><u style={{ height: `${(x.value / most) * 100}%` }} /></i>)}</div>
    <div className="columns__ends soft" aria-hidden="true"><span>{list[0]?.name}</span><span>{list.at(-1)?.name}</span></div></figure>
}
const DAY = 86_400_000
export const dayName = (day: string, year = false) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`))
const monthName = (month: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`))
/** Every day of the last so many, oldest first, also those with nothing. A year goes by months: 365 columns say nothing. */
export function inTime(days: number, values: Map<string, number>, said: (x: number) => string) {
  const all = Array.from({ length: days }, (_, i) => new Date(Date.now() - (days - 1 - i) * DAY).toISOString().slice(0, 10)), sums = new Map<string, number>()
  const months = days > 100
  for (const d of all) { const k = months ? d.slice(0, 7) : d; sums.set(k, (sums.get(k) ?? 0) + (values.get(d) ?? 0)) }
  return [...sums].map(([k, value]) => ({ name: months ? monthName(k) : dayName(k), value, said: said(value) }))
}
