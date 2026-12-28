import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { atOf, type Here, hereOf, type Now, personNow } from "../../../../../businesses"
import { amountOf } from "../../../../../components/money-words"
import { Button } from "../../../../../components/request-actions"
import { CarrierForm, DaysForm } from "../../../../../components/sold-actions"
import { orderOf, piecesOf, STATE, STATE_TONE, VIEW } from "../../../../../components/sold-words"
import { dayOf } from "../../../../../components/when"
import { Badge } from "../../../../../components/work"
import { listOf, type Loose, soldOn, troublesIn, type View, VIEWS } from "../../../../../sold"
import { carriersIn, tripsInTrouble, tripsOn } from "../../../../../trips"
import { Box, missing, reached, SignIn } from "../../parts"

export const metadata: Metadata = { title: "Orders" }
const NOTHING: Record<View, string> = { ready: "Nothing has to be sent now.", returns: "Nobody is sending anything back.", sent: "Nothing is on its way.", delivered: "Nothing has arrived that isn’t finished.", waiting: "Every order is paid.", closed: "No order is finished yet.", cancelled: "Nothing was cancelled.", all: "Nothing was sold yet." }

/** The orders of one place, for those who sell there, or of a whole store, for its people. What has to be sent comes first. */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params, q = await searchParams, at = atOf(id)
  if (!soldOn() || !at || "business" in at) notFound()
  const now = await personNow(await headers()), person = now.person
  if (!person) return <SignIn state={now.state} to={`/business/${id}/orders`} />
  const find = typeof q.find === "string" ? q.find.trim().slice(0, 100) : "", view = find ? "all" : VIEWS.find((v) => v === q.view) ?? "ready", page = Math.min(100_000, Math.max(1, Math.trunc(Number(q.page)) || 1))
  return reached(async () => {
    // Somebody else's looks the same as one that doesn't exist. Whoever works there and may not see orders reads so.
    const here = await hereOf(person, at).catch(missing)
    if (!here.may.includes("orders.see")) return <section className="box"><h1>Orders</h1><p>You may not do this. Ask the owner.</p><p><a href="/business">See where you work</a></p></section>
    const inStore = "store" in at, [list, ready, returns] = await Promise.all([listOf(person, at, view, page, find), ...(["ready", "returns"] as const).map((v) => listOf(person, at, v))]), waits: Partial<Record<View, number>> = { ready: ready!.count, returns: returns!.count }
    const names = new Map(here.places.map((p) => [p.id, p.name])), to = (p: number) => `?${new URLSearchParams({ ...(find ? { find } : { view }), page: String(p) })}`
    return <>
      <div className="head"><h1>{inStore ? `Orders in ${here.names.store}` : `Your orders in ${here.names.store}`}</h1></div>{!inStore && <p className="soft">{here.names.place}</p>}
      {inStore && page === 1 && !find && <Troubles person={person} at={at} id={id} here={here} />}
      {tripsOn() && page === 1 && !find && <Lost person={person} at={at} id={id} here={here} />}
      <nav className="tabs" aria-label="Which orders">{VIEWS.map((v) => <a key={v} href={`?view=${v}`} aria-current={v === view && !find ? "page" : undefined}>{VIEW[v]}{waits[v] ? ` (${waits[v]})` : ""}</a>)}</nav>
      <form className="find" action={`/business/${id}/orders`}><label>Order number <input type="search" name="find" defaultValue={find} maxLength={100} /></label><button className="btn btn--style-secondary">Find</button></form>
      <Box title={find ? `Order ${find}` : VIEW[view]}>{list.parts.length ? <ul className="plain money">{list.parts.map((p) => <li key={p.id}>
        <span><a href={`/business/${id}/orders/${p.id}`}>{orderOf(p)}</a> {(view === "all" || view === "returns") && <Badge tone={STATE_TONE[p.state]}>{STATE[p.state]}</Badge>}{p.test && <> <Badge tone="off">Test</Badge></>}<br /><small>{dayOf(p.placedAt)}, {piecesOf(p.pieces)}{inStore && names.has(p.place) && `, ${names.get(p.place)}`}</small></span>
        <span className="sum">{amountOf(p.goods + p.delivery, p.currency)}{p.refunded > 0 && <small><br />{amountOf(p.refunded, p.currency)} paid back</small>}</span></li>)}</ul> : <p>{find ? "There is no order with this number here." : NOTHING[view]}</p>}
        {list.pages > 1 && <p className="people-do">{page > 1 && <a href={to(page - 1)}>Newer ones</a>}<span className="soft">Page {page} of {list.pages}</span>{page < list.pages && <a href={to(page + 1)}>Older ones</a>}</p>}</Box>
      <p><a href="/business">Where you work</a></p></>
  })
}

/** Trips of the Delivery Engine that go on only when somebody helps. */
async function Lost({ person, at, id, here }: { person: Now; at: object; id: string; here: Here }) {
  const { trips, count } = await tripsInTrouble(person, at), decides = "store" in at && here.may.includes("sellers.decide"), carried = decides ? await carriersIn(person, at) : null
  return <>
    {trips.length > 0 && <Box title="Deliveries that need a person" tone="bad"><ul className="plain">{trips.map((t) => <li key={t.id}><span><a href={`/business/${id}/orders/${t.part}`}>{orderOf(t)}</a><br />{t.trouble ?? "The carrier says something that doesn’t fit. Ask it where the goods are."}</span></li>)}</ul>{count > trips.length && <p className="soft">And {count - trips.length} more, once these are done.</p>}</Box>}
    {carried && <Box title="Who carries the goods"><p>{carried.size ? "The Delivery Engine carries the goods of these sellers. All others send theirs themselves." : "Every seller sends the goods themselves."}</p>
      {carried.size > 0 && <ul className="plain">{[...carried].map(([place, channel]) => { const name = here.places.find((p) => p.id === place)?.name ?? "A seller"; return <li key={place}><b>{name}</b> <span className="soft">as {channel}</span> <Button path="/trips/carrier" body={{ at: id, seller: place, channel: null }} label="They send it themselves" ask={`From now on ${name} sends the goods themselves? What is booked already goes on.`} /></li> })}</ul>}
      {here.places.length > carried.size && <details><summary>Let the Delivery Engine carry a seller’s goods</summary><CarrierForm key={carried.size} at={id} sellers={here.places.filter((p) => !carried.has(p.id))} /></details>}</Box>}</>
}

/** For the store's people: what no program can decide, and the rule for returns. */
async function Troubles({ person, at, id, here }: { person: Now; at: object; id: string; here: Here }) {
  // An order whose refund waits for an answer stands under the refunds, where it can be given.
  const { refunds, returnDays, ...all } = await troublesIn(person, at), orders = all.orders.filter((o) => !refunds.some((r) => r.order === o.id)), may = here.may.includes("orders.refund")
  return <>
    {orders.length > 0 && <Box title="Orders that need a person" tone="bad"><ul className="plain">{orders.map((o) => <li key={o.id}><span><b>{orderOf({ number: o.number, order: o.id })}</b><br />{o.trouble}</span></li>)}</ul><p className="soft">They are tried again by themselves. An order leaves this list once it is put right.</p></Box>}
    {refunds.length > 0 && <Box title="Money that was paid back in Medusa" tone="part"><p>Medusa doesn’t say for whose goods. It counts for a seller only once you have chosen.</p><ul className="plain people">{await Promise.all(refunds.map(async (r) => <li key={r.id}><Whose person={person} at={at} id={id} r={r} here={here} may={may} /></li>))}</ul></Box>}
    {here.may.includes("orders.rules") ? <Box title="Sending goods back"><p>Customers can send goods back for {returnDays} days after delivery. Another number counts for new orders only, and a seller’s money waits as long.</p><details><summary>Change it</summary><DaysForm key={returnDays} at={id} days={returnDays} /></details></Box> : null}</>
}
async function Whose({ person, at, id, r, here, may }: { person: Now; at: object; id: string; r: Loose; here: Here; may: boolean }) {
  const { parts } = await listOf(person, at, "all", 1, r.order), sum = amountOf(r.amount, r.currency), called = (place: string) => here.places.find((p) => p.id === place)?.name ?? "This seller"
  return <div className="person"><p><b>{sum}</b> for {orderOf(r)}</p>{may ? <><p>Whose goods was it for?</p><p className="people-do">{parts.map((p) => <Button key={p.id} path="/sold/claim" body={{ at: id, part: p.id, refund: r.id }} label={called(p.place)} ask={`Count ${sum} as paid back for ${called(p.place)}? It lowers what they earned, and can’t be undone.`} />)}</p></> : <p>Somebody who may pay customers back decides.</p>}</div>
}
