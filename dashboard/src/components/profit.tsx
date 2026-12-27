import { notFound } from "next/navigation"
import type { AdminViewServerProps } from "payload"
import { may } from "../access"
import { PERIODS, Say, type Shop, shopsWithOrders, wish } from "../orders"
import { campaignName, type Cost, type Credit, currenciesOf, major, type Report, reportOf, reportsOn, shopFor, WRITES } from "../profit"
import { price } from "./orders"
import { WriteSpending } from "./profit-actions"
import { Button } from "./request-actions"
import { dayOf, timeOf } from "./when"
import { Badge, Card, Facts, n, Pick, PickShop, Table, Tiles, Work } from "./work"

/** What a shop sold, what brought it, and what is left. Three figures that are never mixed, and none that is only a guess. */
const orders = (x: number) => (x === 1 ? "1 order" : `${n(x)} orders`), sum = (x: number | null, currency: string) => price(x === null ? null : major(x, currency), currency)
const short = (day: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(day)).replaceAll(" ", "\u00a0")
const MISSING: Record<Cost, (x: number) => string> = {
  goods: (x) => `What the goods cost the shop, for ${orders(x)}`, payment: (x) => `The fees for taking the payment, for ${orders(x)}`, packing: (x) => `What packing cost, for ${orders(x)}`,
  delivery: (x) => `What delivery cost the shop, for ${orders(x)}`, commission: (x) => `Commission for partners, for ${orders(x)}`,
  spent: (x) => `What ${x === 1 ? "1 campaign" : `${n(x)} campaigns`} cost. Write it down below, also when it was free: then write 0`,
}
const nameOf = (c: Credit) => (c.kind === "campaign" ? campaignName(c) : c.kind === "partner" ? `Partner ${c.code}` : "No campaign or partner known")

function One({ r, complete, money, alone }: { r: Report; complete: boolean; money: boolean; alone: boolean }) {
  const c = r.currency, paid = r.lines.filter((l) => l.credit.kind === "campaign"), open = paid.filter((l) => l.spent === null).length, known = paid.reduce((a, l) => a + (l.spent ?? 0), 0), any = r.orders.counted > 0 || r.orders.paidBack > 0
  // Nothing known is no 0, neither for sales while orders may be missing nor for spending that nobody wrote down.
  const sold = (x: number | null) => (any || complete ? sum(x, c) : "Not known"), spent = !paid.length || open === paid.length ? "Not known" : sum(known, c)
  const missing = [...(complete ? [] : ["Whether all orders of these days are here"]), ...(Object.entries(r.missing) as [Cost, number][]).map(([k, x]) => MISSING[k](x))]
  // A column that would only hold strokes stays out.
  const profits = r.lines.some((l) => l.profit !== null), each = r.lines.some((l) => l.credit.kind === "campaign" && l.spentPerOrder !== null)
  return <section className="panel"><h2>{alone ? "The figures" : `In ${c}`}</h2>
    <Tiles list={[...(money ? [{ name: "Generated", value: sold(r.generated), more: "Paid for goods and delivery, less what was paid back. Without tax" }, { name: "Attributed", value: sold(r.attributed), more: "The part that came by a campaign or a partner. It is in “Generated” already: never add the two" }] : [{ name: "Paid orders", value: any || complete ? n(r.orders.counted) : "Not known" }]),
      { name: "Spent on campaigns", value: spent, more: open && open < paid.length ? `Without ${open === 1 ? "1 campaign" : `${n(open)} campaigns`} that nobody wrote down` : paid.length ? undefined : "Nobody wrote anything down for these days" },
      ...(money ? [{ name: "Profit", value: r.profit === null ? "No figure yet" : sum(r.profit, c), more: r.profit === null ? "Because something is missing, see below" : "Generated, less every cost. Rent and wages are not in it" }] : [])]} />
    {money && r.profit === null && <div className="spent-missing"><h3>What is missing for a profit figure</h3><ul>{missing.map((x) => <li key={x}>{x}</li>)}</ul></div>}
    {r.lines.length > 0 && <><h3>What brought the orders</h3><Table columns={[{ name: "Came by" }, { name: "Paid orders", num: true, label: true }, ...(money ? [{ name: "Generated", num: true, label: true }] : []), { name: "Spent", num: true, label: true }, ...(each ? [{ name: "Spent for each order", num: true, label: true }] : []), ...(profits ? [{ name: "Profit", num: true, label: true }] : [])]}
      rows={r.lines.map((l) => ({ key: nameOf(l.credit), cells: [nameOf(l.credit), n(l.orders), ...(money ? [l.orders || complete ? sum(l.generated, c) : "–"] : []), l.credit.kind !== "campaign" ? "–" : l.spent === null ? <span className="warn">Not written down</span> : sum(l.spent, c), ...(each ? [l.credit.kind === "campaign" ? sum(l.spentPerOrder, c) : "–"] : []), ...(profits ? [sum(l.profit, c)] : [])] }))} /></>}
    <Facts list={[["Counted", orders(r.orders.counted)], ["Paid back", r.orders.paidBack ? orders(r.orders.paidBack) : null], ["Not paid yet", r.orders.unpaid ? `${orders(r.orders.unpaid)}, not in the figures` : null], ["Cancelled", r.orders.cancelled ? `${orders(r.orders.cancelled)}, not in the figures` : null], ["Tests", r.orders.test ? `${orders(r.orders.test)}, not in the figures` : null]]} />
  </section>
}

export async function ProfitPage(props: AdminViewServerProps) {
  if (!reportsOn()) notFound()
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req, asked = (name: string) => String([searchParams?.[name]].flat()[0] ?? "")
  const shops = await shopsWithOrders(payload, user, "reports.see"), mine = shops.find((s) => s.key === asked("shop")) ?? shops[0]
  if (!mine) return <Work props={props} title="Sales and profit"><p>You don't see the numbers of any shop. Ask the person who runs yours.</p></Work>
  const days = wish.days(asked("days")), link = (more: object) => `/admin/profit?${new URLSearchParams({ shop: mine.key, days: String(days), ...more })}`
  let content: React.ReactNode
  try { content = await inside(await shopFor(payload, user, mine.id), days, props) } catch (error) {
    if (!(error instanceof Say)) throw error
    content = <p role="alert" className="desk-bad">{error.message}</p>
  }
  return <Work props={props} title={`Sales and profit of ${mine.name}`}>
    <div className="work-picks"><PickShop shops={shops} now={mine.key} page="/admin/profit" more={{ days: String(days) }} link={(key) => link({ shop: key })} />
      <Pick label="Days" list={PERIODS.map((d) => ({ name: `Last ${d} days`, to: link({ days: String(d) }), now: d === days }))} /></div>
    {content}</Work>
}

async function inside(shop: Shop, days: number, props: AdminViewServerProps) {
  const { payload, user } = props.initPageResult.req, { reports, ordersUntil, complete, from, last, written: { entries, more } } = await reportOf(shop, days), writes = may(user, shop.id, WRITES), path = `/shops/${shop.id}/spending`
  const people = new Map((await payload.find({ collection: "staff", depth: 0, pagination: false, overrideAccess: true, select: { name: true }, where: { id: { in: [...new Set(entries.flatMap((e) => [e.by, e.takenBackBy ?? []].flat()))].map(Number) } } })).docs.map((p) => [String(p.id), p.name])), who = (id: string) => people.get(id) ?? "somebody who left"
  const { selling } = await payload.findByID({ collection: "shops", id: shop.id, depth: 0, overrideAccess: true, select: { selling: true } }), sells = [...(selling?.checkoutCountries ?? []), selling?.priceCountry].filter((x) => typeof x === "string")
  const campaigns = [...new Map(reports.flatMap((r) => r.lines).sort((a, b) => Number(a.spent !== null) - Number(b.spent !== null)).flatMap(({ credit: c }) => (c.kind === "campaign" ? [[JSON.stringify([c.source, c.medium, c.name]), { source: c.source, medium: c.medium, name: c.name, label: campaignName(c) }] as const] : []))).values()]
  const tests = reports.some((r) => r.orders.perhapsTest) || !reports.some((r) => r.orders.counted)
  return <>
    <div className="panel spent-note" role="note"><p><b>{dayOf(from)} to {dayOf(last)}.</b> An order counts on the day it was placed. Today isn’t in it, because the day isn’t over. Days are in UTC.</p>
      <ul><li>{complete ? "All orders of these days are here." : ordersUntil ? `Orders are surely all here until ${timeOf(ordersUntil)} UTC. Later ones may be missing.` : "It isn’t known whether all orders of these days are here. Some may be missing, so the figures can be too low."}</li>
        {tests && <li>Test orders are not told apart yet. If somebody ordered to try the shop, that order is in the figures.</li>}
        <li>This page is for deciding, not for the books. The books are in ERPNext.</li></ul></div>
    {!shop.money && <p role="note">You don’t see what orders brought in, because you may not see the amounts of orders in this shop. What campaigns cost and how many orders they brought is here.</p>}
    {reports.length === 0 ? <p className="work-none">No orders and no spending are known for these days.</p> : reports.map((r) => <One key={r.currency} r={r} complete={complete} money={shop.money} alone={reports.length === 1} />)}
    <div className="split">
      <div className="split__main"><Card title="What was written down">
        {entries.length === 0 ? <p>Nothing yet.</p> : <Table columns={[{ name: "Campaign" }, { name: "Days", label: true }, { name: "Cost", num: true, label: true }, { name: "Written by", label: true }, { name: "" }]} rows={entries.map((e) => ({ key: e.id, cells: [campaignName(e), e.firstDay === e.lastDay ? short(e.firstDay) : `${short(e.firstDay)} to ${short(e.lastDay)}`, sum(e.amount, e.currency), e.takenBackBy ? `${who(e.by)}. Taken back by ${who(e.takenBackBy)}` : who(e.by),
          <span key="b" className="people-acts">{e.takenBackBy ? <Badge tone="off">Taken back</Badge> : writes && <Button path={path} body={{ do: "take-back", entry: e.id }} label="Take back" ask={`Take back ${sum(e.amount, e.currency)} for ${campaignName(e)}? It no longer counts. It stays in this list, marked as taken back.`} />}</span>] }))} />}
        {more && <p>These are the newest {n(entries.length)}. Older ones still count.</p>}
        <p className="soft">The newest first, also for other days than those above. A cost for several days is spread evenly over them, and only the part that falls into the days above counts there.</p></Card></div>
      {writes && <div className="split__side"><Card title="Write down what a campaign cost">
        <WriteSpending path={path} campaigns={campaigns} currencies={currenciesOf(sells, [...reports, ...entries].map((x) => x.currency))} written={entries.map((e) => e.id)} first={from} last={last} />
        <p className="soft">Use the same words as in the campaign’s link, or its orders and its cost don’t meet. Use the currency customers pay in: two currencies are never added up. An entry can’t be changed. Take a wrong one back and write a new one.</p></Card></div>}
    </div>
  </>
}
