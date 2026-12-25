import { DefaultTemplate } from "@payloadcms/next/templates"
import type { AdminViewServerProps } from "payload"
import { countries } from "countries-list"
import type { Source, Step } from "@/settings/measure"
import { isOwner, shopsOf } from "../access"
import { Reads } from "./reads"
import { report, SEEN, WORDS_DAYS } from "../totals"

/** From a visit to an order, for one shop: how many, and where people stop. Every number is one the shop counted. */
const PERIODS = [7, 30, 90]
const SOURCE: Record<Source, string> = { search: "Search engines", ai: "AI assistants", social: "Social media", chat: "WhatsApp and other chats", email: "Email", ad: "Paid adverts", own: "The company's other website", other: "Other websites", direct: "Typed, saved, or not said" }
const WAY: [Step, string][] = [["basket", "Began a basket"], ["address", "Opened the address page"], ["delivery", "Opened the delivery page"], ["pay", "Opened the payment choice"], ["sent", "Sent to the payment page"], ["order", "Order made"]]
const n = (x: number) => x.toLocaleString("en")
const nameOf = (c: string) => countries[c.toUpperCase() as keyof typeof countries]?.name ?? c.toUpperCase()

function Bars({ title, list, share }: { title: string; list: [string, number][]; /** Says each as a part of this. */ share?: { of: number; word: string } }) {
  const most = Math.max(1, ...list.map(([, x]) => x))
  return <table className="totals-bars"><caption>{title}</caption>
    <thead><tr><th scope="col">What</th><th scope="col">How many</th>{share && <th scope="col">{share.word}</th>}<td aria-hidden /></tr></thead>
    <tbody>{list.map(([name, x]) => <tr key={name}><th scope="row">{name}</th><td>{n(x)}</td>{share && <td>{share.of ? `${Math.round((x / share.of) * 100)}%` : "–"}</td>}<td aria-hidden><span style={{ width: `${(x / most) * 100}%` }} /></td></tr>)}</tbody>
  </table>
}

const STYLE = `.totals { display: grid; gap: 32px; max-width: 60rem; padding-bottom: 60px } .totals p, .totals h1, .totals h2 { margin: 0 } .totals nav { display: flex; flex-wrap: wrap; gap: 8px 16px }
.totals nav a[aria-current] { font-weight: 600; text-decoration: none } .totals .soft { color: var(--theme-elevation-650) }
.totals dl { display: flex; flex-wrap: wrap; gap: 16px 40px; margin: 0 } .totals dd { margin: 0; font-size: 28px; line-height: 1.3 }
.totals table { border-collapse: collapse; width: 100% } .totals caption { text-align: left; font-size: 18px; font-weight: 600; padding-bottom: 8px }
.totals th, .totals td { text-align: right; font-weight: 400; padding: 6px 12px 6px 0; border-bottom: 1px solid var(--theme-elevation-100); font-variant-numeric: tabular-nums } .totals th:first-child { text-align: left }
.totals thead th { color: var(--theme-elevation-650) } .totals-bars tr > td:last-child { width: 40%; text-align: left } .totals-bars span { display: block; height: 12px; min-width: 1px; background: #257de0; border-radius: 0 4px 4px 0 }
@media (max-width: 600px) { .totals-bars tr > td:last-child { display: none } }`

export async function TotalsPage({ initPageResult: { req, permissions, visibleEntities, locale }, params, searchParams }: AdminViewServerProps) {
  const { payload, user } = req
  const frame = (inside: React.ReactNode) => <DefaultTemplate i18n={req.i18n} locale={locale} params={params} payload={payload} permissions={permissions} req={req} searchParams={searchParams} user={user ?? undefined} visibleEntities={visibleEntities}>
    <div className="gutter--left gutter--right totals"><style>{STYLE}</style><h1>From visits to orders</h1>{inside}</div></DefaultTemplate>
  // The person's own shops and no other: the rules of the shops decide.
  // Payload answers a person without any shop, such as order staff, with an error and not with an empty list.
  const { docs: shops } = isOwner(user) || shopsOf(user).length ? await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, sort: "name", overrideAccess: false, user }) : { docs: [] }
  const asked = (name: string) => String([searchParams?.[name]].flat()[0] ?? "")
  const shop = shops.find((s) => s.key === asked("shop")) ?? shops[0]
  if (!shop) return frame(<p>No shop has been given to you yet. Ask the platform owner.</p>)
  const days = PERIODS.find((d) => String(d) === asked("days")) ?? 30, country = /^[a-z]{2}$/.test(asked("country")) ? asked("country") : undefined
  const r = await report(payload, shop.id, days, country), had = (s: Step) => r.steps[s] ?? 0
  const link = (more: { shop?: string; days?: number; country?: string }) => `/admin/totals?${new URLSearchParams(Object.entries({ shop: shop.key, days, ...(country && !("shop" in more) ? { country } : {}), ...more }).flatMap(([k, v]) => (v ? [[k, String(v)]] : [])))}`
  const pick = (label: string, list: [string, string, boolean][]) => <nav aria-label={label}>{list.map(([name, to, now]) => <a key={to} href={to} aria-current={now ? "page" : undefined}>{name}</a>)}</nav>
  const places = [...new Set([...r.countries, ...(country ? [country] : [])])]
  return frame(<>
    <div style={{ display: "grid", gap: 12 }}>
      {shops.length > 1 && pick("Shop", shops.map((s) => [s.name, link({ shop: s.key }), s === shop]))}
      {pick("Days", PERIODS.map((d) => [`Last ${d} days`, link({ days: d }), d === days]))}
      {places.length > 0 && pick("Country", [["All countries", link({ country: "" }), !country], ...places.map((c) => [nameOf(c), link({ country: c }), c === country] as [string, string, boolean])])}
    </div>
    {Object.keys(r.steps).length === 0 ? <p>Nothing was counted for {shop.name} in this time. {shop.selling?.measure ? "The shop sends its numbers within a minute of a visit." : "Counting is switched off: the platform owner can switch it on under Countries and payment."}</p> : <>
      <dl>{([["visit", "Visits"], ["product", "Looks at products"], ["search", "Searches"], ["order", "Orders made"]] as const).map(([s, name]) => <div key={s}><dt className="soft">{name}</dt><dd>{n(had(s))}</dd></div>)}</dl>
      <Bars title="Where baskets stop" list={WAY.map(([s, name]) => [name, had(s)])} share={{ of: had("basket"), word: "Of baskets begun" }} />
      {r.sources.length > 0 && <Bars title="What brought the visits" list={r.sources.map(([s, x]) => [SOURCE[s], x])} share={{ of: had("visit"), word: "Of visits" }} />}
      <Reads payload={payload} shop={shop.id} days={days} country={country} names={SOURCE} />
      <section><h2 style={{ fontSize: 18 }}>Searches that found nothing</h2>
        <p>{n(had("empty"))} of {n(had("search"))} searches.</p>
        {r.words.length > 0 && <table><thead><tr><th scope="col">Words</th><th scope="col">Times</th></tr></thead><tbody>{r.words.map(([w, x]) => <tr key={w}><th scope="row">{w}</th><td>{n(x)}</td></tr>)}</tbody></table>}
        <p className="soft">Only words searched at least {SEEN} times show here. They are deleted after {WORDS_DAYS} days.</p></section>
      <details><summary>Day by day</summary><table><thead><tr><th scope="col">Day</th><th scope="col">Visits</th><th scope="col">Baskets begun</th><th scope="col">Orders made</th></tr></thead>
        <tbody>{r.days.map((d) => <tr key={d.day}><th scope="row">{d.day}</th><td>{n(d.visit)}</td><td>{n(d.basket)}</td><td>{n(d.order)}</td></tr>)}</tbody></table></details>
    </>}
    <p className="soft">These numbers show where people stop. They are not the books: nobody is followed, so one person can be several visits, and an order is missing if the customer never came back from the payment page. A basket can begin on one day and be ordered on another. Money paid, refunds, costs and profit are not connected yet. Look at Medusa and ERPNext for those.</p>
  </>)
}
