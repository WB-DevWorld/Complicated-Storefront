import { notFound } from "next/navigation"
import type { AdminViewServerProps } from "payload"
import { goodsOf, goodsOn, type GoodsReport } from "../goods"
import { PERIODS, Say, type Shop, shopsWithOrders, wish } from "../orders"
import { major, shopFor } from "../profit"
import { orNothing, report, WORDS_DAYS } from "../totals"
import { price } from "./orders"
import { dayOf, timeOf } from "./when"
import { Badge, Card, type Column, n, Pick, PickShop, Table, Tiles, Work } from "./work"

/** What sells in a shop, what doesn't, and what customers wanted and couldn't have. It says what it doesn't know. */
const TOP = 10
const pieces = (x: number) => (x === 1 ? "1 piece" : `${n(x)} pieces`), people = (x: number) => (x === 1 ? "1 customer" : `${n(x)} customers`)
const money = (list: { currency: string; amount: number }[] | null) => list?.map((a) => price(major(a.amount, a.currency), a.currency)).join(" and ") || "–"
const STOCK = { all: ["In stock", "on"], some: ["Partly sold out", "part"], none: ["Sold out", "bad"] } as const
const WHY: Record<GoodsReport["doubts"][number]["why"], (kinds: string[]) => string> = {
  none: () => "It is on sale and has no variant, so nobody can buy it",
  place: (k) => `Stock is counted, but no number was ever entered where this shop sells from: ${k.join(", ")}`,
  never: (k) => `Counted, and never in stock in all the time we looked: ${k.join(", ")}`,
  mixed: (k) => `Some variants are counted and these are not, so they never sell out: ${k.join(", ")}`,
}

export async function GoodsPage(props: AdminViewServerProps) {
  if (!goodsOn()) notFound()
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req, asked = (name: string) => String([searchParams?.[name]].flat()[0] ?? "")
  const shops = await shopsWithOrders(payload, user, "reports.see"), mine = shops.find((s) => s.key === asked("shop")) ?? shops[0]
  if (!mine) return <Work props={props} title="What sells"><p>You don't see the numbers of any shop. Ask the person who runs yours.</p></Work>
  const days = wish.days(asked("days")), link = (more: object) => `/admin/goods?${new URLSearchParams({ shop: mine.key, days: String(days), ...more })}`
  let content: React.ReactNode
  try { content = await inside(await shopFor(payload, user, mine.id), days, props) } catch (error) {
    if (!(error instanceof Say)) throw error
    content = <p role="alert" className="desk-bad">{error.message}</p>
  }
  return <Work props={props} title={`What sells in ${mine.name}`}>
    <div className="work-picks"><PickShop shops={shops} now={mine.key} page="/admin/goods" more={{ days: String(days) }} link={(key) => link({ shop: key })} />
      <Pick label="Days" list={PERIODS.map((d) => ({ name: `Last ${d} days`, to: link({ days: String(d) }), now: d === days }))} /></div>
    {content}</Work>
}

/** The first few, and the rest behind a click. */
function List({ columns, rows, all }: { columns: Column[]; rows: { key: string; cells: React.ReactNode[] }[]; /** How many there are at all. */ all: number }) {
  return <><Table columns={columns} rows={rows.slice(0, TOP)} />
    {rows.length > TOP && <details><summary>{n(rows.length - TOP)} more</summary><Table columns={columns} rows={rows.slice(TOP)} /></details>}
    {all > rows.length && <p className="soft">These are the first {n(rows.length)} of {n(all)}.</p>}</>
}

async function inside(shop: Shop, days: number, props: AdminViewServerProps) {
  const { payload, user } = props.initPageResult.req, [r, seen] = await Promise.all([goodsOf(payload, user, shop, days), orNothing(report(payload, shop.id, days))])
  const { selling } = await payload.findByID({ collection: "shops", id: shop.id, depth: 0, overrideAccess: true, select: { selling: true } })
  const read = r.stockReadAt !== null, paid = r.source === "orders", amounts = r.best.some((b) => b.amounts?.length)
  const nameOf = (x: { product: string | null; title: string | null }) => { const name = x.title ?? "Not in the shop any more"; return r.products && x.product && x.title ? <a href={`/admin/shop-products?${new URLSearchParams({ shop: shop.key, product: x.product })}`}>{name}</a> : x.title ? name : <>{name} <span className="soft">({x.product})</span></> }
  const waiting = r.wishes === "hidden" || r.wishes === "away" ? [] : r.wishes, notRead = <p>Not known yet: stock was not read from Medusa so far. It is read regularly from the first time somebody opens this page.</p>
  return <>
    <div className="panel spent-note" role="note"><p><b>{dayOf(r.from)} to {dayOf(r.last)}.</b> Today isn’t in it, because the day isn’t over. Days are in UTC.</p>
      <ul>{paid ? <><li>Sales are orders that were paid, less what came back.</li><li>{r.complete ? "All orders of these days are here." : r.ordersUntil ? `Orders are surely all here until ${timeOf(r.ordersUntil)} UTC. Later ones may be missing.` : "It isn’t known whether all orders of these days are here, so the figures can be too low."}</li></>
        : <><li>Sales are pieces in the orders that the shop counted, whether they were paid or not. What they brought isn’t known here yet.</li>{selling?.measure ? <li>An order is missing if the customer never came back from the payment page.</li> : <li><b>Counting is switched off in this shop,</b> so nothing sold shows here. The platform owner can switch it on under Countries and payment.</li>}</>}
        <li>{r.stockReadAt ? `Stock is what Medusa said on ${timeOf(r.stockReadAt)} UTC. Medusa has the last word.` : "Stock was not read from Medusa so far, so what is sold out or slow isn’t known."}</li></ul></div>
    <Tiles list={[{ name: "Pieces sold", value: n(r.pieces), more: `${n(r.earlier)} in the ${days} days before` }, { name: "Products on sale", value: r.onSale === null ? "Not known" : n(r.onSale) }, { name: "Sold out", value: r.soldOut === null ? "Not known" : n(r.soldOut), more: r.soldOut === null ? undefined : "On sale, and no variant can be bought" }]} />
    <Card title="Sells best">{r.best.length === 0 ? <p>{paid || selling?.measure ? "Nothing sold in these days." : "Not known, because counting is switched off."}</p> : <List all={r.all.best} columns={[{ name: "Product" }, { name: "Pieces", num: true, label: true }, { name: "Before", num: true, label: true }, ...(amounts ? [{ name: "Brought", num: true, label: true }] : []), { name: "Stock now", label: true }]}
      rows={r.best.map((b) => ({ key: b.product ?? `typed ${b.title}`, cells: [nameOf(b), n(b.pieces), n(b.earlier), ...(amounts ? [money(b.amounts)] : []), b.stock ? <Badge key="s" tone={STOCK[b.stock][1]}>{STOCK[b.stock][0]}</Badge> : "–"] }))} />}
      {r.best.length > 0 && <p className="soft">“Before” is the same number of days before these.{amounts ? " “Brought” is without tax and delivery." : ""}</p>}</Card>
    <Card title="Sold out, and wanted">{!read ? notRead : r.gone.length === 0 ? <p>Nothing that sold lately{r.wishes === "hidden" ? "" : " or that customers wait for"} is sold out.</p> : <List all={r.all.gone} columns={[{ name: "Product" }, { name: "What is out", label: true }, { name: "Sold in these days", num: true, label: true }, { name: "Before", num: true, label: true }, ...(r.wishes === "hidden" ? [] : [{ name: "Customers waiting", num: true, label: true }]), { name: "Days without stock", num: true, label: true }]}
      rows={r.gone.map((g) => ({ key: g.product!, cells: [nameOf(g), g.whole ? "All of it" : g.kinds.join(", "), n(g.pieces), n(g.earlier), ...(r.wishes === "hidden" ? [] : [r.wishes === "away" ? "Not known" : n(g.people)]), `${n(g.days)} of ${n(r.stockDays)}`] }))} />}
      {read && r.gone.length > 0 && <p className="soft">{r.stockDays < days && `Stock was looked at on ${r.stockDays} of these ${days} days. `}A day counts when nobody could buy it at any look that day.{!paid && " Where only some variants are out, the pieces sold are those of the whole product."}</p>}</Card>
    <Card title="Slow, with stock">{!read ? notRead : r.slow.length === 0 ? <p>Nothing. No stock lasts longer than half a year at the pace of these days.</p> : <List all={r.all.slow} columns={[{ name: "Product" }, { name: "Pieces sold", num: true, label: true }, ...(r.products ? [{ name: "In stock", num: true, label: true }, { name: "Lasts about", num: true, label: true }] : [])]}
      rows={r.slow.map((s) => ({ key: s.product!, cells: [nameOf(s), n(s.pieces), ...(r.products ? [n(s.available!), s.lasts === null ? "None sold" : `${n(Math.round(s.lasts / 30))} months`] : [])] }))} />}
      {read && r.slow.length > 0 && <p className="soft">Stock that lasts longer than half a year at the pace of these days. Products made in these days are left out.{r.products && " “In stock” is the variant that has most, because several can be cut from one stock."}</p>}</Card>
    {r.categories.length > 0 && <Card title="Categories"><List all={r.all.categories} columns={[{ name: "Category" }, { name: "Pieces", num: true, label: true }, ...(amounts ? [{ name: "Brought", num: true, label: true }] : [])]} rows={r.categories.map((c) => ({ key: c.name, cells: [c.name, n(c.pieces), ...(amounts ? [money(c.amounts)] : [])] }))} /><p className="soft">A product in two categories counts in both, so don’t add them up.</p></Card>}
    <div className="pair">
      <Card title="Searches that found nothing">{!seen ? <p>Can’t be shown right now.</p> : seen.words.length === 0 ? <p>None that several people made.</p> : <Table columns={[{ name: "Words" }, { name: "Times", num: true, label: true }]} rows={seen.words.slice(0, TOP).map(([w, x]) => ({ key: w, cells: [w, n(x)] }))} />}
        <p className="soft">Today is in these. Words are kept for {WORDS_DAYS} days. <a href={`/admin/totals?${new URLSearchParams({ shop: shop.key })}`}>All searches and visits</a></p></Card>
      {r.wishes !== "hidden" && <Card title="What customers ask for">{r.wishes === "away" ? <p>Can’t be shown right now.</p> : waiting.length === 0 ? <p>Nobody waits for anything.</p> : <Table columns={[{ name: "What" }, { name: "Who asked", num: true, label: true }, { name: "How many", num: true, label: true }]} rows={waiting.slice(0, TOP).map((w) => ({ key: String(w.id), cells: [w.title, people(w.people), pieces(w.pieces)] }))} />}
        <p className="soft"><a href={`/admin/wants?${new URLSearchParams({ shop: shop.key })}`}>Everything that customers ask for</a></p></Card>}
    </div>
    <Card title="Where the stock says two things">{!read ? notRead : r.doubts.length === 0 ? <p>Nothing found.</p> : <List all={r.all.doubts} columns={[{ name: "Product" }, { name: "What is odd", label: true }]} rows={r.doubts.map((d) => ({ key: `${d.product} ${d.why}`, cells: [nameOf(d), WHY[d.why](d.kinds)] }))} />}
      {read && r.doubts.length > 0 && <p className="soft">Stock is changed in ERPNext or Medusa, not here.</p>}</Card>
  </>
}
