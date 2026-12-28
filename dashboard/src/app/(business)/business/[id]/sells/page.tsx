import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { APIError } from "payload"
import type { ReactNode } from "react"
import { atOf, businessesOn, personNow } from "../../../../../businesses"
import { pieces, STOCK, WHY } from "../../../../../components/goods-words"
import { amountOf } from "../../../../../components/money-words"
import { dayOf, timeOf } from "../../../../../components/when"
import { Badge, n } from "../../../../../components/work"
import { goodsHere, goodsOn } from "../../../../../goods"
import { PERIODS, wish } from "../../../../../orders"
import { Box, reached, SignIn } from "../../parts"

export const metadata: Metadata = { title: "What sells" }
const TOP = 10
type Row = { key: string; name: ReactNode; more?: ReactNode; end?: ReactNode }
/** The first few, and the rest behind a click. `all`: how many there are at all. */
const List = ({ rows, all }: { rows: Row[]; all: number }) => { const some = (list: Row[]) => <ul className="plain money">{list.map((r) => <li key={r.key}><span>{r.name}{r.more && <><br /><small>{r.more}</small></>}</span>{r.end && <span>{r.end}</span>}</li>)}</ul>
  return <>{some(rows.slice(0, TOP))}{rows.length > TOP && <details><summary>{n(rows.length - TOP)} more</summary>{some(rows.slice(TOP))}</details>}{all > rows.length && <p className="soft">These are the first {n(rows.length)} of {n(all)}.</p>}</> }

/** What sells in a store, for its people, or what one seller sells there, for those who sell. */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params, at = atOf(id), days = wish.days(String((await searchParams).days ?? ""))
  if (!goodsOn() || !businessesOn() || !at || "business" in at) notFound()
  const now = await personNow(await headers()), person = now.person
  if (!person) return <SignIn state={now.state} to={`/business/${id}/sells`} />
  return reached(async () => {
    // Somebody else's looks the same as one that doesn't exist. Whoever works there and may not see this reads so.
    const r = await goodsHere(person, at, days).catch((error: unknown) => { if (error instanceof APIError && error.status === 404) notFound(); if (error instanceof APIError && error.status === 403) return error.message; throw error })
    if (typeof r === "string") return <section className="box"><h1>What sells</h1><p>{r}</p><p><a href="/business">See where you work</a></p></section>
    const top = <><div className="head"><h1>{r.seller ? "What you sell" : "What sells"} in {r.name}</h1></div>{r.seller && <p className="soft">{r.seller}</p>}
      <nav className="tabs" aria-label="Days">{PERIODS.map((d) => <a key={d} href={`?days=${d}`} aria-current={d === days ? "page" : undefined}>Last {d} days</a>)}</nav></>
    if (r.notYet) return <>{top}<Box title="Not known yet"><p>The orders of this store were not read so far. Your numbers show here once they are.</p></Box></>
    const paid = r.source === "orders", read = r.stockReadAt !== null, nameOf = (x: { product: string | null; title: string | null }) => x.title ?? <>Not in the store any more <small>({x.product})</small></>, notRead = <p>Not known yet: stock was not read so far. It is read regularly from the first time somebody opens this page.</p>
    return <>{top}
      <Box title="In short"><dl className="facts"><div><dt>Pieces sold</dt><dd>{n(r.pieces)}, and {n(r.earlier)} in the {days} days before</dd></div><div><dt>Products on sale</dt><dd>{r.onSale === null ? "Not known" : n(r.onSale)}</dd></div><div><dt>Sold out</dt><dd>{r.soldOut === null ? "Not known" : n(r.soldOut)}</dd></div></dl>
        <p className="soft">{dayOf(r.from)} to {dayOf(r.last)}, in UTC. Today isn’t in it. {paid ? "Counted are orders that were paid, less what came back. Test payments are left out." : "Counted are pieces in orders, whether they were paid or not."} {paid && !r.complete && (r.ordersUntil ? `Orders are surely all here until ${timeOf(r.ordersUntil)} UTC. Later ones may be missing.` : "Some orders may be missing.")} {r.stockReadAt && `Stock is of ${timeOf(r.stockReadAt)} UTC.`}</p></Box>
      <Box title="Sells best">{r.best.length === 0 ? <p>Nothing sold in these days.</p> : <List all={r.all.best} rows={r.best.map((b) => ({ key: b.product ?? `typed ${b.title}`, name: nameOf(b), more: `${n(b.earlier)} in the days before${b.amounts?.length ? `, brought ${b.amounts.map((a) => amountOf(a.amount, a.currency)).join(" and ")}` : ""}`, end: <>{b.stock && b.stock !== "all" && <Badge tone={STOCK[b.stock][1]}>{STOCK[b.stock][0]}</Badge>} <b className="sum">{pieces(b.pieces)}</b></> }))} />}
        {r.best.some((b) => b.amounts?.length) && <p className="soft">What goods brought is without tax and delivery, and before commission.</p>}</Box>
      <Box title="Sold out, and it sold lately">{!read ? notRead : r.gone.length === 0 ? <p>Nothing that sold lately is sold out.</p> : <List all={r.all.gone} rows={r.gone.map((g) => ({ key: g.product!, name: nameOf(g), more: `${g.whole ? "All of it" : g.kinds.join(", ")}. Without stock on ${n(g.days)} of ${n(r.stockDays)} days that we looked`, end: <b className="sum">{pieces(g.pieces)}</b> }))} />}</Box>
      <Box title="Slow, with stock">{!read ? notRead : r.slow.length === 0 ? <p>Nothing. No stock lasts longer than half a year at the pace of these days.</p> : <List all={r.all.slow} rows={r.slow.map((s) => ({ key: s.product!, name: nameOf(s), more: `${pieces(s.available!)} in stock${s.lasts === null ? "" : `, enough for about ${n(Math.round(s.lasts / 30))} months`}`, end: s.pieces ? <b className="sum">{pieces(s.pieces)}</b> : "None sold" }))} />}</Box>
      {read && r.doubts.length > 0 && <Box title="Where the stock says two things"><List all={r.all.doubts} rows={r.doubts.map((d) => ({ key: `${d.product} ${d.why}`, name: nameOf(d), more: WHY[d.why](d.kinds) }))} /></Box>}</>
  })
}
