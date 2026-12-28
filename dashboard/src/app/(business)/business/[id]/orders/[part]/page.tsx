import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import { atOf, hereOf, personNow } from "../../../../../../businesses"
import { WithWords } from "../../../../../../components/money-actions"
import { amountOf } from "../../../../../../components/money-words"
import { Button } from "../../../../../../components/request-actions"
import { countryOf } from "../../../../../../components/seller-words"
import { LookAgain } from "../../../../../../components/setup-look"
import { PiecesForm, Print, ReceivedForm, RefundForm } from "../../../../../../components/sold-actions"
import { CONDITION, orderOf, PARCEL, PARCEL_TONE, picksUp, piecesOf, REASON, REFUND, REFUND_TONE, RETURN, RETURN_TONE, STATE, STATE_TONE, whyOf } from "../../../../../../components/sold-words"
import { differs, STATUS, TRIP, TRIP_TONE } from "../../../../../../components/trip-words"
import { dayOf, timeOf } from "../../../../../../components/when"
import { Badge } from "../../../../../../components/work"
import { type Full, oneOf, type Parcel, type Pieces, type Return, soldOn } from "../../../../../../sold"
import { carriersIn, type Trip, tripsOf, tripsOn } from "../../../../../../trips"
import { Box, missing, reached, SignIn } from "../../../parts"

export const metadata: Metadata = { title: "One order" }
/** What everything on this page needs. `at`: the store or the place, as in the address. */
type Of = { p: Full; at: string; may: { send: boolean; refund: boolean }; trips: Trip[]; /** The Delivery Engine carries this seller's goods. */ carried: boolean }

/** One seller's part of an order: what to pack, where it goes, and everything that can happen to it afterwards. */
export default async function Page({ params }: { params: Promise<{ id: string; part: string }> }) {
  const { id, part } = await params, at = atOf(id)
  if (!soldOn() || !at || "business" in at || !/^prt_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(part)) notFound()
  const now = await personNow(await headers()), person = now.person
  if (!person) return <SignIn state={now.state} to={`/business/${id}/orders/${part}`} />
  return reached(async () => {
    const here = await hereOf(person, at).catch(missing), back = <p className="no-print"><a href={`/business/${id}/orders`}>All orders</a></p>
    if (!here.may.includes("orders.see")) return <section className="box"><h1>Orders</h1><p>You may not do this. Ask the owner.</p><p><a href="/business">See where you work</a></p></section>
    const p = await oneOf(person, at, part).catch(missing), [trips, carriers] = tripsOn() ? await Promise.all([tripsOf(person, at, part), carriersIn(person, at)]) : [[], new Map()], x: Of = { p, trips, carried: carriers.has(p.place), at: id, may: { send: here.may.includes("orders.send"), refund: here.may.includes("orders.refund") } }
    const seller = "place" in at ? here.names.place : here.places.find((y) => y.id === p.place)?.name, waits = p.parcels.some((y) => y.state === "asked" || (y.state === "sent" && y.arrived)) || p.refunds.some((y) => y.state === "asked") || trips.some((t) => !t.trouble && (t.state === "asked" || t.state === "cancelling"))
    return <>{back}
      <div className="head"><h1>{orderOf(p)}</h1><Badge tone={STATE_TONE[p.state]}>{STATE[p.state]}</Badge>{p.test && <Badge tone="off">Test</Badge>}</div>
      <p className="soft">{seller && `${seller} in `}{here.names.store}, ordered on {timeOf(p.placedAt)}</p>
      {p.test && <p role="note" className="soft no-print">Paid with a test key. Send nothing.</p>}
      {waits && <LookAgain waits say="The last change is being written down. This page looks again by itself." />}
      <div className="no-print"><Next {...x} /></div>
      <Goods p={p} />
      <Where p={p} />
      <Trips {...x} /><Send {...x} /><Parcels {...x} /><Returns {...x} /><Refunds {...x} /><Cancel {...x} />
      {back}</>
  })
}

/** What to do now, in words, so that nobody has to guess it from what can be pressed. */
function Next({ p, trips }: Of) {
  const taken = p.state === "ready" && trips.length > 0 && !fresh(p, trips).length
  const asked = p.returns.some((r) => r.state === "asked"), coming = p.returns.some((r) => r.state === "agreed")
  const says: ReactNode = asked ? "A customer wants to send something back. Say yes or no below." : taken ? (trips.some((t) => t.trouble) ? "The delivery needs your help. See below what is wrong." : "Pack these goods. The Delivery Engine takes them, and writes down here what becomes of them.") : coming ? "Something is coming back. Press below once it is here: then the customer gets the money." : p.state === "sent" && p.parcels.every((x) => x.state !== "sent" || carries(trips, x)) ? "The Delivery Engine has it, and writes down here when it arrives." : {
    waiting: "Don’t send anything yet. This order isn’t paid, and shows under “To send” by itself once it is.",
    ready: p.parcels.some((x) => x.state === "back") ? "A parcel came back. Send it again, or cancel what is in it." : p.parcels.some((x) => x.state === "sent" || x.state === "delivered") ? "Some of it has gone out. Pack and send the rest." : picksUp(p) ? "Pack these goods. The customer comes for them once you press below that they are ready." : "Pack these goods, send them, and then write below what you sent.",
    sent: picksUp(p) ? "The customer reads that the goods can be collected. Say below when they have them." : "Everything has gone out. Say below when it arrived, or if it came back.", delivered: "The customer has it. There is nothing to do unless they want to send something back.",
    closed: "This order is finished. Nothing more can come back.", cancelled: "Nothing of it is sent. What was paid went back to the customer." }[p.state]
  return <Box title="What to do now" tone={["ready"].includes(p.state) || asked || coming ? "part" : undefined}><p>{says}</p>{p.held.length > 0 && <p className="soft">The seller’s money for this order waits until {p.held.includes("return") ? "the return" : "what is open about it"} is settled.</p>}</Box>
}

const nameOf = (l: Full["lines"][number]) => (l.variant && l.variant !== "Default variant" ? `${l.title}, ${l.variant}` : l.title)
/** "2 × Pot, 1 × Cup" */
const What = ({ p, lines }: { p: Full; lines: Pieces[] }) => <>{lines.map((x) => { const l = p.lines.find((y) => y.id === x.line); return `${x.pieces} × ${l ? nameOf(l) : "?"}` }).join(", ")}</>
function Goods({ p }: { p: Full }) {
  return <Box title="The goods"><ul className="plain money">
    {p.lines.map((l) => <li key={l.id}><span><b>{l.pieces} ×</b> {nameOf(l)}{l.left > 0 && l.left < l.pieces && p.state === "ready" && <><br /><small>{piecesOf(l.left)} to send still</small></>}</span><span className="sum">{amountOf(l.total, p.currency)}</span></li>)}
    {(p.delivery > 0 || p.deliveryBy) && <li><span>{p.deliveryBy ?? "Delivery"}</span><span className="sum">{amountOf(p.delivery, p.currency)}</span></li>}
    <li><b>{p.paidAt ? `Paid on ${dayOf(p.paidAt)}` : "Together"}</b><b className="sum">{amountOf(p.goods + p.delivery, p.currency)}</b></li>
    {p.refunded > 0 && <li><span>Paid back</span><span className="sum">{amountOf(p.refunded, p.currency)}</span></li>}</ul></Box>
}

/** Asked from Medusa each time and kept nowhere. It is there only while goods can be on their way. */
function Where({ p }: { p: Full }) {
  const r = p.receiver
  if (!["ready", "sent", "delivered"].includes(p.state)) return null
  if (!r) return <Box title="Where it goes" tone="bad"><p>The address can’t be shown right now. Load this page again in a few minutes.</p></Box>
  return <Box title="Where it goes"><address className="where">{[r.name, r.company, ...r.address, [r.town, r.region].filter(Boolean).join(", "), countryOf(r.country)].filter(Boolean).map((l, i) => <span key={i} className="line">{l}</span>)}{r.phone && <a href={`tel:${r.phone.replace(/[^+\d]/g, "")}`}>{r.phone}</a>}</address>
    <p className="soft no-print">Use it only to send this order. It is gone from here once the order is finished.</p>
    {p.state === "ready" && <p className="people-do no-print"><Print>Print the packing slip</Print></p>}</Box>
}

const total = (all: { lines: Pieces[] }[]) => { const n = new Map<string, number>(); for (const { line, pieces } of all.flatMap((x) => x.lines)) n.set(line, (n.get(line) ?? 0) + pieces); return n }
/** Pieces on a trip that no carrier has yet. Sent by hand as well, they would go out twice. */
const waiting = (trips: Trip[]) => trips.filter((t) => t.state !== "ended").flatMap((t) => (t.groups.length ? t.groups.filter((g) => !g.parcel && g.status !== "cancelled") : [{ lines: t.lines }]))
/** The carrier says itself what becomes of this parcel, unless something went wrong there. */
const carries = (trips: Trip[], x: Parcel) => trips.some((t) => !t.trouble && t.groups.some((g) => g.parcel === x.id) && !t.groups.some((g) => g.attention))
/** What came back goes out as the same parcel, so it isn't offered for a new one. */
const fresh = (p: Full, trips: Trip[]) => { const back = total([...p.parcels.filter((x) => x.state === "back"), ...waiting(trips)]); return p.lines.map((l) => ({ id: l.id, name: nameOf(l), most: l.left - (back.get(l.id) ?? 0) })).filter((l) => l.most > 0) }
function Send({ p, at, may, trips, carried }: Of) {
  const lines = fresh(p, trips)
  if (p.state !== "ready" || !lines.length) return null
  const pick = picksUp(p)
  return <div className="no-print"><Box title={pick ? "Ready to collect?" : "Send it"}>{!may.send ? <p>Somebody who may send orders goes on from here.</p> : <><p>{carried && "Only if you send it yourself, without the Delivery Engine. "}{pick ? "The customer comes for these goods. Say what is packed and can be collected." : "Write down what you sent. You can send some now and the rest later."}</p>
    <PiecesForm key={lines.map((l) => `${l.id} ${l.most}`).join()} path="/sold/send" body={{ at, part: p.id }} lines={lines} start="all" about={pick ? undefined : "parcel"} label={pick ? "Ready to collect" : "I have sent this"} main={!carried} /></>}</Box></div>
}

function Parcels(x: Of) {
  const { p } = x
  return p.parcels.length > 0 && <div className="no-print"><Box title="Parcels"><ul className="plain people">{p.parcels.map((parcel) => <li key={parcel.id}><OneParcel {...x} x={parcel} /></li>)}</ul></Box></div>
}
function OneParcel({ x, p, at, may, trips }: Of & { x: Parcel }) {
  const theirs = carries(trips, x), booked = total(waiting(trips))
  const again = x.lines.map((l) => ({ id: l.line, name: "", most: Math.min(l.pieces, p.lines.find((y) => y.id === l.line)?.left ?? 0) })).filter((l) => l.most > 0)
  return <div className="person"><p><b><What p={p} lines={x.lines} /></b> <Badge tone={PARCEL_TONE[x.state]}>{x.state === "sent" && picksUp(p) ? "Ready to collect" : PARCEL[x.state]}</Badge></p>
    <p className="soft">Written down on {dayOf(x.at)}{x.carrier && `, with ${x.carrier}`}{x.tracking && (/^https:\/\//.test(x.tracking) ? <>, <a href={x.tracking} target="_blank" rel="noreferrer nofollow">where it is now</a></> : `, number ${x.tracking}`)}</p>{x.problem && <p className="desk-bad">{x.problem}</p>}
    {may.send && x.state === "sent" && !x.arrived && !theirs && <><Button path="/sold/arrived" body={{ at, parcel: x.id }} label={picksUp(p) ? "It was collected" : "It arrived"} ask="Has the customer got it? The days for sending goods back begin now." />
      <WithWords path="/sold/came-back" body={{ at, parcel: x.id }} label={picksUp(p) ? "Nobody collected it" : "It came back"} say="Why?" name="why" more={picksUp(p) ? "Such as: they didn’t come in time. Then you can offer it again or cancel it." : "Such as: nobody was there. Then you can send it again."} /></>}
    {may.send && x.state === "back" && p.state === "ready" && again.length > 0 && !again.some((l) => booked.has(l.id)) && <details><summary>Send it again</summary><PiecesForm path="/sold/send" body={{ at, part: p.id }} lines={again} fixed start="all" about={picksUp(p) ? undefined : "parcel"} label={picksUp(p) ? "Ready to collect again" : "I have sent it again"} /></details>}</div>
}

/** What the Delivery Engine does with these goods. */
function Trips({ p, at, may, trips, carried }: Of) {
  const back = p.parcels.some((x) => x.state === "back"), left = p.state === "ready" && (fresh(p, trips).length > 0 || (back && !waiting(trips).length))
  if (!trips.length && !(carried && left)) return null
  return <div className="no-print"><Box title="The Delivery Engine" tone={trips.some((t) => t.trouble || t.groups.some((g) => g.attention)) ? "bad" : undefined}>
    {trips.length > 0 && <ul className="plain people">{trips.map((t) => <li key={t.id}><OneTrip t={t} p={p} at={at} may={may.send} /></li>)}</ul>}
    {carried && left && (may.send ? <><p>{trips.length ? "Some goods are on no trip yet." : "It carries this seller’s goods, but nothing is booked yet."}</p><Button path="/trips/book" body={{ at, part: p.id }} label={trips.length ? "Book the rest" : "Book it"} /></> : <p>Somebody who may send orders books what is left.</p>)}</Box></div>
}
function OneTrip({ t, p, at, may }: { t: Trip; p: Full; at: string; may: boolean }) {
  const body = { at, trip: t.id }, open = t.state === "asked" || t.state === "booked", free = !t.groups.length || t.groups.some((g) => !g.parcel && g.status !== "cancelled")
  return <div className="person"><p><b>{t.pickup ? "The customer collects it" : "Brought to the customer"}</b> <Badge tone={TRIP_TONE[t.state]}>{TRIP[t.state]}</Badge></p>
    <p className="soft">{t.bookedAt ? `Booked on ${timeOf(t.bookedAt)}` : `Asked for on ${timeOf(t.askedAt)}`}{t.cost !== null && `, costs ${amountOf(t.cost, t.currency)}`}</p>
    {t.trouble && <p className="desk-bad">{t.trouble}</p>}{t.differs.map((d) => <p key={d} className="soft">{differs(d)}{d === "amount_differs" && ` (${amountOf(t.charged, t.currency)})`}. The trip goes on.</p>)}
    {t.groups.length === 0 && <p><What p={p} lines={t.lines} /></p>}{t.groups.length > 0 && <ul className="plain">{t.groups.map((g) => <li key={g.id}><span><What p={p} lines={g.lines} />: {g.status ? STATUS[g.status] : "Not fetched yet"}{g.at && <small>, {timeOf(g.at)}</small>}{g.attention && <><br /><span className="desk-bad">The carrier says something that doesn’t fit. Ask it where these goods are.</span></>}</span></li>)}</ul>}
    {may && t.trouble && t.state !== "ended" && <Button path="/trips/again" body={body} label="Try again" />}
    {may && open && free && <Button path="/trips/cancel" body={body} label="Call it off" ask="Call off what the carrier hasn’t fetched yet? Then you can book it again, or send it yourself." />}</div>
}

function Returns(x: Of) {
  const { p, at, may } = x
  // What was never sent can't come back, and what is coming already doesn't twice.
  const gone = total(p.refunds.filter((r) => r.why === "not-sent" && r.state !== "refused")), back = total(p.returns.filter((r) => r.state !== "refused" && r.state !== "withdrawn"))
  const lines = p.lines.map((l) => ({ id: l.id, name: nameOf(l), most: l.pieces - (gone.get(l.id) ?? 0) - (back.get(l.id) ?? 0) })).filter((l) => l.most > 0), open = may.refund && ["sent", "delivered"].includes(p.state) && lines.length > 0
  return (p.returns.length > 0 || open) && <div className="no-print"><Box title="Goods that come back">
    {p.returns.length > 0 && <ul className="plain people">{p.returns.map((r) => <li key={r.id}><OneReturn {...x} r={r} /></li>)}</ul>}
    {open && <details><summary>Write down that a customer sends something back</summary><p>Nothing is paid back before the goods are here.</p><PiecesForm key={lines.map((l) => `${l.id} ${l.most}`).join()} path="/sold/return" body={{ at, part: p.id }} lines={lines} start="none" about="return" label="Write it down" /></details>}</Box></div>
}
function OneReturn({ r, p, at, may }: Of & { r: Return }) {
  const body = { at, return: r.id }, left = p.delivery - p.refunds.filter((x) => x.state !== "refused").reduce((n, x) => n + x.delivery, 0)
  // They are here, but Medusa refused to pay back.
  const again = r.state === "received" && p.refunds.findLast((x) => x.why === "return")?.state === "refused"
  return <div className="person"><p><b><What p={p} lines={r.lines} /></b> <Badge tone={RETURN_TONE[r.state]}>{RETURN[r.state]}</Badge></p><p className="soft">{REASON[r.reason] ?? r.reason}{r.condition && `. ${CONDITION[r.condition] ?? r.condition}`}. Asked on {dayOf(r.at)}</p>{r.note && <p>The customer writes: “{r.note}”</p>}{r.answer && <p>Your answer: “{r.answer}”</p>}
    {may.refund && r.state === "asked" && <><Button path="/sold/decide" body={{ ...body, to: "agree" }} label="Agree" ask="Agree that these goods come back? The customer gets the money once they are here." /><WithWords path="/sold/decide" body={{ ...body, to: "refuse" }} label="Refuse" say="Why?" name="why" more="The customer reads this." /></>}
    {may.refund && (r.state === "agreed" || again) && <ReceivedForm at={at} id={r.id} delivery={left > 0} />}
    {may.refund && r.state === "agreed" && <Button path="/sold/decide" body={{ ...body, to: "withdraw" }} label="They aren’t coming" ask="Close this return? The customer keeps the goods, and gets no money." />}</div>
}

function Refunds({ p, at, may }: Of) {
  const had = p.refunds.filter((r) => r.state !== "refused"), goods = p.goods - had.reduce((n, r) => n + r.goods, 0), delivery = p.delivery - had.reduce((n, r) => n + r.delivery, 0), left = may.refund && p.paidAt !== null && p.state !== "cancelled" && goods + delivery > 0
  // The seller's money may have been paid out by then, so the back end lets only the store pay back.
  const over = left && p.state === "closed" && at === p.place, open = left && !over
  return (p.refunds.length > 0 || left) && <div className="no-print"><Box title="Money back">
    {p.refunds.length > 0 && <ul className="plain money">{p.refunds.map((r) => <li key={r.id}><span><Badge tone={REFUND_TONE[r.state]}>{REFUND[r.state]}</Badge><br /><small>{dayOf(r.at)}: {whyOf(r.why)}{r.lines.length > 0 && <>, <What p={p} lines={r.lines} /></>}</small>{r.problem && <><br /><span className="desk-bad">{r.problem}</span></>}</span><span className="sum">{amountOf(r.goods + r.delivery, p.currency)}</span></li>)}</ul>}
    {over && <p>This order is closed. If the customer should still get money back, ask the store to pay it.</p>}
    {open && <details><summary>Pay back part of the price</summary><p>For when the customer keeps the goods, such as after a small fault. For goods that come back or can’t be sent, use the return or “Cancel” instead.</p><RefundForm key={p.refunds.length} at={at} part={p.id} currency={p.currency} goods={amountOf(goods, p.currency)} delivery={delivery > 0 ? amountOf(delivery, p.currency) : null} /></details>}</Box></div>
}

function Cancel({ p, at, may }: Of) {
  const lines = p.lines.filter((l) => l.left > 0).map((l) => ({ id: l.id, name: nameOf(l), most: l.left }))
  if (!may.refund || p.state !== "ready" || !lines.length) return null
  return <div className="no-print"><Box title="Can’t send it?"><details><summary>Cancel goods</summary><p>Choose what the customer won’t get. They get its price back, and the delivery too if nothing of this order was sent.</p><PiecesForm key={lines.map((l) => `${l.id} ${l.most}`).join()} path="/sold/cancel" body={{ at, part: p.id }} lines={lines} start="none" label="Cancel and pay back" ask="Cancel these pieces? The customer gets the money back, and it can’t be undone." /></details></Box></div>
}
