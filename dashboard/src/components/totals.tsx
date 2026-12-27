import { forStaff } from "../called"
import type { AdminViewServerProps } from "payload"
import { countries } from "countries-list"
import type { Source, Step } from "@/settings/measure"
import { isOwner, shopsWith } from "../access"
import { Reads } from "./reads"
import { orNothing, report, SEEN, WORDS_DAYS } from "../totals"
import { Card, Columns, dayName, inTime, n, Pick, PickShop, Table, Tiles, Work } from "./work"

/** From a visit to an order, for one shop: how many, and where people stop. Every number is one the shop counted. */
const PERIODS = [7, 30, 90]
const SOURCE: Record<Source, string> = { search: "Search engines", ai: "AI assistants", social: "Social media", chat: "WhatsApp and other chats", email: "Email", ad: "Paid adverts", own: "The company's other website", other: "Other websites", direct: "Typed, saved, or not said" }
const WAY: [Step, string][] = [["basket", "Began a basket"], ["address", "Opened the address page"], ["delivery", "Opened the delivery page"], ["pay", "Opened the payment choice"], ["sent", "Sent to the payment page"], ["order", "Order made"]]
const nameOf = (c: string) => countries[c.toUpperCase() as keyof typeof countries]?.name ?? c.toUpperCase()

function Bars({ title, list, share }: { title: string; list: [string, number][]; /** Says each as a part of this. */ share: { of: number; word: string } }) {
  const most = Math.max(1, ...list.map(([, x]) => x))
  return <Card title={title}><div className="sheet"><table className="bars">
    <thead><tr><th scope="col">What</th><th scope="col">How many</th><th scope="col">{share.word}</th><td aria-hidden /></tr></thead>
    <tbody>{list.map(([name, x]) => <tr key={name}><th scope="row">{name}</th><td>{n(x)}</td><td>{share.of ? `${Math.round((x / share.of) * 100)}%` : "–"}</td><td aria-hidden><span style={{ width: `${(x / most) * 100}%` }} /></td></tr>)}</tbody>
  </table></div></Card>
}

export async function TotalsPage(props: AdminViewServerProps) {
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req
  const frame = (inside: React.ReactNode, of = "") => <Work props={props} title={`From visits to orders${of}`}>{inside}</Work>
  // The shops where this person may see the numbers and no other. Somebody can have that without reading the shop's settings.
  const mine = shopsWith(user, "reports.see")
  const shops = isOwner(user) || mine.length ? forStaff((await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, overrideAccess: true, select: { name: true, called: true, key: true, selling: { measure: true } }, where: isOwner(user) ? {} : { id: { in: mine } } })).docs) : []
  const asked = (name: string) => String([searchParams?.[name]].flat()[0] ?? "")
  const shop = shops.find((s) => s.key === asked("shop")) ?? shops[0]
  if (!shop) return frame(<p>You don't see the numbers of any shop. Ask the person who runs yours.</p>)
  const days = PERIODS.find((d) => String(d) === asked("days")) ?? 30, country = /^[a-z]{2}$/.test(asked("country")) ? asked("country") : undefined
  const r = await orNothing(report(payload, shop.id, days, country))
  if (!r) return frame(<p>The numbers can't be shown right now. The shops keep counting, and send what is missing later. Try again in a few minutes.</p>, ` for ${shop.name}`)
  const had = (s: Step) => r.steps[s] ?? 0
  const link = (more: { shop?: string; days?: number; country?: string }) => `/admin/totals?${new URLSearchParams(Object.entries({ shop: shop.key, days, ...(country && !("shop" in more) ? { country } : {}), ...more }).flatMap(([k, v]) => (v ? [[k, String(v)]] : [])))}`
  const places = [...new Set([...r.countries, ...(country ? [country] : [])])]
  const chart = (title: string, what: "visit" | "order") => <Columns title={title} list={inTime(days, new Map(r.days.map((d) => [d.day, d[what]])), (x) => (what === "visit" ? (x === 1 ? "1 visit" : `${n(x)} visits`) : x === 1 ? "1 order" : `${n(x)} orders`))} />
  return frame(<>
    <div className="work-picks">
      <PickShop shops={shops.map((s) => ({ key: s.key, name: s.name }))} now={shop.key} page="/admin/totals" more={{ days: String(days) }} link={(key) => link({ shop: key })} />
      <Pick label="Days" list={PERIODS.map((d) => ({ name: `Last ${d} days`, to: link({ days: d }), now: d === days }))} />
      {places.length > 0 && <Pick label="Country" list={[{ name: "All countries", to: link({ country: "" }), now: !country }, ...places.map((c) => ({ name: nameOf(c), to: link({ country: c }), now: c === country }))]} />}
    </div>
    {Object.keys(r.steps).length === 0 ? <p className="work-none">Nothing was counted for {shop.name} in this time. {shop.selling?.measure ? "The shop sends its numbers within a minute of a visit." : "Counting is switched off: the platform owner can switch it on under Countries and payment."}</p> : <>
      <Tiles list={([["visit", "Visits"], ["product", "Looks at products"], ["search", "Searches"], ["order", "Orders made"]] as const).map(([s, name]) => ({ name, value: n(had(s)), more: s === "order" && had("visit") ? `${((had("order") / had("visit")) * 100).toFixed(1)}% of visits` : undefined }))} />
      <section className="panel"><h2>Day by day</h2><div className="pair">{chart("Visits", "visit")}{chart("Orders made", "order")}</div>
        <details><summary>The same as a table</summary><Table columns={[{ name: "Day" }, { name: "Visits", num: true, label: true }, { name: "Baskets begun", num: true, label: true }, { name: "Orders made", num: true, label: true }]} rows={r.days.map((d) => ({ key: d.day, cells: [dayName(d.day, true), n(d.visit), n(d.basket), n(d.order)] }))} /></details></section>
      <Bars title="Where baskets stop" list={WAY.map(([s, name]) => [name, had(s)])} share={{ of: had("basket"), word: "Of baskets begun" }} />
      {r.sources.length > 0 && <Bars title="What brought the visits" list={r.sources.map(([s, x]) => [SOURCE[s], x])} share={{ of: had("visit"), word: "Of visits" }} />}
      <Reads payload={payload} shop={shop.id} days={days} country={country} names={SOURCE} />
      <Card title="Searches that found nothing">
        <p>{n(had("empty"))} of {n(had("search"))} searches.</p>
        {r.words.length > 0 && <div className="sheet"><table className="bars"><thead><tr><th scope="col">Words</th><th scope="col">Times</th></tr></thead><tbody>{r.words.map(([w, x]) => <tr key={w}><th scope="row">{w}</th><td>{n(x)}</td></tr>)}</tbody></table></div>}
        <p className="soft">Only words searched at least {SEEN} times show here. They are deleted after {WORDS_DAYS} days.</p></Card>
    </>}
    <p className="soft">These numbers show where people stop. They are not the books: nobody is followed, so one person can be several visits, and an order is missing if the customer never came back from the payment page. A basket can begin on one day and be ordered on another. Money paid, refunds, costs and profit are not connected yet. Look at Medusa and ERPNext for those.</p>
  </>, ` for ${shop.name}`)
}
