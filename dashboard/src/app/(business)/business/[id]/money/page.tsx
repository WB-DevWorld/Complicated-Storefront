import { randomUUID } from "node:crypto"
import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { APIError } from "payload"
import { atOf, type Now, personNow } from "../../../../../businesses"
import { CorrectForm, WithWords } from "../../../../../components/money-actions"
import { amountOf, lineOf, PAYOUT, PAYOUT_TONE } from "../../../../../components/money-words"
import { Button } from "../../../../../components/request-actions"
import { dayOf } from "../../../../../components/when"
import { Badge } from "../../../../../components/work"
import { type Balance, type Balances, balancesAt, type Correction, correctionsIn, type Line, moneyOn, type Payout, payoutsAt, statementOf } from "../../../../../money"
import { Box, reached, SignIn } from "../../parts"

export const metadata: Metadata = { title: "Money" }
type Query = Record<string, string | string[] | undefined>

/** The money of a store with its sellers, for the store's people, or of one place as a seller, for those who sell there. */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  const { id } = await params, q = await searchParams, at = atOf(id)
  if (!moneyOn() || !at || "business" in at) notFound()
  const now = await personNow(await headers()), person = now.person
  if (!person) return <SignIn state={now.state} to={`/business/${id}/money`} />
  const before = typeof q.before === "string" && /^\d{1,18}$/.test(q.before) ? q.before : undefined, seller = typeof q.seller === "string" ? q.seller : undefined
  return reached(async () => {
    // Somebody else's looks the same as one that doesn't exist. Whoever works there and may not see money reads so.
    const all = await balancesAt(person, at).catch((error: unknown) => { if (error instanceof APIError && error.status === 404) notFound(); if (error instanceof APIError && error.status === 403) return error.message; throw error })
    if (typeof all === "string") return <section className="box"><h1>Money</h1><p>{all}</p><p><a href="/business">See where you work</a></p></section>
    if (!("store" in at)) return <Seller person={person} all={all} place={id} before={before} />
    if (seller === undefined) return <Store person={person} all={all} store={id} />
    if (!Object.hasOwn(all.names, seller)) notFound()
    return <OneOf person={person} all={all} store={id} place={seller} before={before} />
  })
}

const Test = ({ all }: { all: Balances }) => all.test && <p role="note" className="soft">Only test payments are counted here. No real money has moved.</p>
const Sum = ({ minor, currency }: { minor: number; currency: string }) => <b className="sum">{amountOf(minor, currency)}</b>
const Balanced = ({ list, whose }: { list: Balance[]; whose: "you" | "seller" }) => (list.length ? <>{list.map((b) => <dl key={b.currency} className="facts">
  <div><dt>{b.balance < 0 ? (whose === "you" ? "You owe" : "They owe") : whose === "you" ? "Yours now" : "Theirs now"}</dt><dd><Sum minor={Math.abs(b.balance)} currency={b.currency} /></dd></div>
  <div><dt>Can be paid out</dt><dd>{amountOf(Math.max(0, b.free), b.currency)}</dd></div>{b.onItsWay !== 0 && <div><dt>In a payout that isn’t finished</dt><dd>{amountOf(b.onItsWay, b.currency)}</dd></div>}</dl>)}
  {list.some((b) => b.balance > Math.max(0, b.free)) && <p className="soft">The rest waits until the time for returns is over, or because something is open about an order.</p>}</> : <p>Nothing was sold yet.</p>)

const Statement = ({ said: { lines, more }, link, older }: { said: { lines: Line[]; more: boolean }; link: (before?: string) => string; older: boolean }) => <Box title="Every movement">
  {lines.length ? <ul className="plain money">{lines.map((l) => <li key={l.id}><span>{lineOf(l.what)}{l.note && <>: “{l.note}”</>}<br /><small>{dayOf(l.at)}{l.number !== null ? `, order ${l.number}` : l.order && `, order ${l.order.slice(-8)}`}</small></span><Sum minor={l.amount} currency={l.currency} /></li>)}</ul> : <p>{older ? "There are no older ones." : "None yet."}</p>}
  {(more || older) && <p className="people-do">{older && <a href={link()}>The newest</a>}{more && <a href={link(lines.at(-1)!.id)}>Older ones</a>}</p>}</Box>
const Payouts = ({ list, names }: { list: Payout[]; /** For the store's people. */ names?: Record<string, string> }) => <ul className="plain money">{list.map((p) => <li key={p.id}><span>{names && <><b>{names[p.place]}</b> </>}<Badge tone={PAYOUT_TONE[p.state]}>{PAYOUT[p.state]}</Badge><br />
  <small>{dayOf(p.endedAt ?? p.approvedAt ?? p.proposedAt)}{p.reference && `, reference ${p.reference}`}{p.why && `: “${p.why}”`}</small></span><Sum minor={p.amount} currency={p.currency} /></li>)}</ul>

/** For those who sell: everything of theirs, and nothing to decide. */
async function Seller({ person, all, place, before }: { person: Now; all: Balances; place: string; before: string | undefined }) {
  const [payouts, said] = await Promise.all([payoutsAt(person, { place }), statementOf(person, { place }, before)])
  return <><div className="head"><h1>Your money in {all.name}</h1></div><p className="soft">{all.names[place]}</p><Test all={all} />
    <Box title="How it stands"><Balanced list={all.sellers} whose="you" /></Box>
    {payouts.length > 0 && <Box title="Payouts"><Payouts list={payouts} /></Box>}
    <Statement said={said} older={before !== undefined} link={(b) => `/business/${place}/money${b ? `?before=${b}` : ""}`} /></>
}

/** For the store's people. What waits for somebody comes first. */
async function Store({ person, all, store }: { person: Now; all: Balances; store: string }) {
  const [payouts, corrections] = await Promise.all([payoutsAt(person, { store }), correctionsIn(person, store)]), me = person.who.id, open = payouts.filter((p) => ["proposed", "approved"].includes(p.state)), asked = corrections.filter((c) => c.state === "proposed"), over = payouts.filter((p) => !open.includes(p))
  const sellers = Object.entries(all.names).map(([id, name]) => ({ id, name, list: all.sellers.filter((b) => b.place === id) })).sort((a, b) => Number(b.list.length > 0) - Number(a.list.length > 0) || a.name.localeCompare(b.name))
  return <><div className="head"><h1>Money in {all.name}</h1></div><Test all={all} /><p><a href={`/business/${store}/money/rules`}>How money is handled here</a></p>
    {open.length > 0 && <Box title="Payouts to finish" tone="part"><ul className="plain people">{open.map((p) => <li key={p.id}><ToFinish p={p} name={all.names[p.place]!} store={store} me={me} may={all.may.includes("payouts.approve")} /></li>)}</ul></Box>}
    {asked.length > 0 && <Box title="Corrections to decide" tone="part"><ul className="plain people">{asked.map((c) => <li key={c.id}><ToDecide c={c} name={all.names[c.place]!} store={store} me={me} may={all.may.includes("ledger.correct")} /></li>)}</ul></Box>}
    <Box title="Sellers">{sellers.length ? <ul className="plain money">{sellers.map((s) => <li key={s.id}><span><a href={`?seller=${s.id}`}>{s.name}</a>{s.list.map((b) => b.free > 0 && <small key={b.currency}><br />{amountOf(b.free, b.currency)} can be paid out</small>)}</span><span>{s.list.length ? s.list.map((b) => <span key={b.currency} className="line"><Sum minor={b.balance} currency={b.currency} /></span>) : <span className="soft">Nothing yet</span>}</span></li>)}</ul> : <p>Nobody else sells here yet.</p>}
      <p className="soft">The amount is all that belongs to the seller now. Below nothing, the seller owes it.</p></Box>
    <Box title="The store’s own">{all.store?.length ? <ul className="plain money">{all.store.map((b) => <li key={b.currency}><span>{b.balance < 0 ? "The store owes the platform" : "Left in the platform’s account"}</span><Sum minor={Math.abs(b.balance)} currency={b.currency} /></li>)}</ul> : <p>Nothing yet.</p>}
      {all.plan?.length ? <><ul className="plain money">{all.plan.map((b) => <li key={b.currency}><span>Not paid yet for the store’s plan</span><Sum minor={-b.balance} currency={b.currency} /></li>)}</ul><p className="soft">It isn’t taken from what the store sells. The platform writes down when it is paid.</p></> : null}</Box>
    {over.length > 0 && <Box title="Finished payouts"><Payouts list={over.slice(0, 50)} names={all.names} /></Box>}
    {corrections.length > asked.length && <Box title="Decided corrections"><ul className="plain money">{corrections.filter((c) => c.state !== "proposed").slice(0, 50).map((c) => <li key={c.id}><span><b>{all.names[c.place]}</b> <Badge tone={c.state === "approved" ? "on" : "off"}>{c.state === "approved" ? "Booked" : "Refused"}</Badge><br /><small>{dayOf(c.decidedAt!)}: “{c.why}”</small></span><Sum minor={c.amount} currency={c.currency} /></li>)}</ul></Box>}</>
}
function ToFinish({ p, name, store, me, may }: { p: Payout; name: string; store: string; me: string; may: boolean }) {
  const body = { store, id: p.id }, sum = amountOf(p.amount, p.currency)
  return <div className="person"><p><b>{name}</b> <Sum minor={p.amount} currency={p.currency} /> <Badge tone="part">{PAYOUT[p.state]}</Badge></p><p className="soft">Prepared on {dayOf(p.proposedAt)} by {p.proposedBy === me ? "you" : "somebody else here"}</p>
    {!may ? <p>Somebody who may approve payouts goes on from here.</p> : p.state === "approved" ? <>
      <p>Now pay {sum} to {name}, in the bank or at Paystack. This page sends no money. Then write down what the bank or Paystack calls it.</p>
      <WithWords path="/money/paid" body={body} label="It is paid" say="The reference" name="reference" more="From the bank or Paystack. It can’t be changed afterwards." /><WithWords path="/money/stop" body={body} label="It wasn’t paid" say="Why?" name="why" more={`${name} reads this, and the money is theirs again.`} /></> : <>
      {p.proposedBy === me ? <p>You prepared it, so another person has to approve it.</p> : <Button path="/money/approve" body={body} label="Approve" ask={`Approve ${sum} for ${name}?`} />}
      <WithWords path="/money/stop" body={body} label="Refuse" say="Why?" name="why" more={`${name} reads this, and the money is theirs again.`} /></>}</div>
}
function ToDecide({ c, name, store, me, may }: { c: Correction; name: string; store: string; me: string; may: boolean }) {
  const body = { store, id: c.id }, sum = amountOf(Math.abs(c.amount), c.currency), says = c.amount > 0 ? `${name} gets ${sum} from the store` : `The store gets ${sum} from ${name}`
  return <div className="person"><p><b>{says}</b></p><p>“{c.why}”</p><p className="soft">Asked for on {dayOf(c.proposedAt)} by {c.proposedBy === me ? "you" : "somebody else here"}</p>
    {may ? <>{c.proposedBy === me ? <p>You asked for it, so another person has to say yes.</p> : <Button path="/money/decide" body={{ ...body, yes: true }} label="Yes, book it" ask={`${says}. Book it? It can’t be taken out of the books again.`} />}
      <Button path="/money/decide" body={{ ...body, yes: false }} label={c.proposedBy === me ? "Take it back" : "No"} /></> : <p>Somebody who may correct the books decides.</p>}</div>
}

/** One seller, for the store's people. */
async function OneOf({ person, all, store, place, before }: { person: Now; all: Balances; store: string; place: string; before: string | undefined }) {
  const at = { store, place }, [payouts, said] = await Promise.all([payoutsAt(person, { store }), statementOf(person, at, before)]), name = all.names[place]!, mine = all.sellers.filter((b) => b.place === place), theirs = payouts.filter((p) => p.place === place), open = theirs.filter((p) => ["proposed", "approved"].includes(p.state)), back = `/business/${store}/money`
  return <><p><a href={back}>All sellers in {all.name}</a></p><div className="head"><h1>{name}</h1></div><Test all={all} />
    <Box title="How it stands"><Balanced list={mine} whose="seller" />
      {all.may.includes("payouts.propose") && mine.filter((b) => b.free > 0).map((b) => (open.some((p) => p.currency === b.currency) ? <p key={b.currency}>Another payout in {b.currency} has to be finished first. <a href={back}>See it</a></p>
        : <Button key={b.currency} path="/money/propose" body={{ store, seller: place, id: randomUUID(), currency: b.currency }} label={`Prepare a payout of ${amountOf(b.free, b.currency)}`} ask={`Prepare a payout of ${amountOf(b.free, b.currency)} to ${name}? Another person then approves it.`} to={back} />))}</Box>
    {theirs.length > 0 && <Box title="Payouts"><Payouts list={theirs} /></Box>}
    {all.may.includes("ledger.correct") && mine.length > 0 && <Box title="Correct the books"><details><summary>Ask for a correction</summary><p>For what no refund or payout says, such as an agreement after a complaint. Nothing is booked before a second person says yes.</p><CorrectForm store={store} seller={place} name={name} number={randomUUID()} currencies={mine.map((b) => b.currency)} /></details></Box>}
    <Statement said={said} older={before !== undefined} link={(b) => `?${new URLSearchParams({ seller: place, ...(b ? { before: b } : {}) })}`} /></>
}
