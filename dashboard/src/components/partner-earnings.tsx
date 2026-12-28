import type { Earned, Earnings, EarnState, Partner } from "../partners"
import { major } from "../profit"
import { price, time } from "./orders"
import { HandOn, TermsForm } from "./partner-actions"
import { Button } from "./request-actions"
import { Badge, Card, n, Table, Tiles, type Tone } from "./work"

/** What referral partners earn: worked out by the back end, approved here, and booked and paid by ERPNext. */
const STATE: Record<EarnState, [string, Tone]> = { ready: ["Ready to approve", "part"], change: ["Changed since it was approved", "part"], look: ["Needs a look", "part"], own: ["Their own order", "part"], approved: ["Approved", "on"], left: ["Decided: earns nothing", "off"], early: ["Still waiting", "off"], unsure: ["Still waiting", "off"], unpaid: ["Not paid yet", "off"], lost: ["Cancelled or paid back", "off"], campaign: ["Came by a newer campaign", "off"], "no-terms": ["No terms on that day", "off"] }
const TODO: EarnState[] = ["ready", "change", "look", "own"], AT_ONCE = 200
const sum = (x: number | null, currency: string) => price(x === null ? null : major(x, currency), currency)
const day = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d))
const percent = (rate: number) => `${rate / 100}%`, days = (x: number) => (x === 1 ? "1 day" : `${x} days`)
const item = (o: Earned, what: "approve" | "leave") => ({ order: o.order, state: o.state, step: o.step, base: o.base, rate: o.rate, amount: o.amount, do: what })
const nowOf = (terms: Earnings["terms"]) => { const today = new Date().toISOString(), t = terms.filter((x) => x.from <= today.slice(0, 10)).reduce<Earnings["terms"][number] | null>((a, x) => (a && a.from >= x.from ? a : x), null); return t ? `${percent(t.rate)} after ${days(t.waitingDays)}` : "None" }

/** All partners of a shop: how much there is to do. */
export const EarningsList = ({ partners, earned, money, to }: { partners: Partner[]; earned: Earnings[]; money: boolean; to: (code: string) => string }) => <Card title="What they earn" icon="money">
  <Table columns={[{ name: "Partner" }, { name: "Code" }, { name: "Terms", label: true }, { name: "Ready to approve", num: true, label: true }, { name: "Needs a decision", num: true, label: true }, { name: "Still waiting", num: true, label: true }, ...(money ? [{ name: "Approved, not in ERPNext yet", num: true, label: true }] : [])]}
    rows={partners.flatMap((p) => { const e = earned.find((x) => x.code === p.code); return e ? [{ key: p.code, cells: [p.name, <a key="c" href={to(p.code)}>{p.code}</a>, nowOf(e.terms), n(e.ready), n(e.judge), n(e.waiting), ...(money ? [e.pay.length ? e.pay.map((x) => <div key={x.currency}>{sum(x.amount, x.currency)}</div>) : "–"] : [])] }] : [] })} />
  <p className="soft">Since each partner was written down, whatever days are chosen above. ERPNext books and pays: nothing is paid here.</p></Card>

/** One partner. `approves`: this person may approve and hand on. `sets`: they may set terms. `order`: the way to an order, null for whoever may not see orders. They see how many. */
export function PartnerEarnings({ e, until, path, money, approves, sets, order }: { e: Earnings; until: string | null; path: string; money: boolean; approves: boolean; sets: boolean; order: ((id: string) => string) | null }) {
  const orders = e.orders ?? [], todo = orders.filter((o) => TODO.includes(o.state)), rest = orders.filter((o) => !TODO.includes(o.state)), ready = todo.filter((o) => o.state === "ready").slice(0, AT_ONCE), open = e.pay.filter((p) => p.amount !== 0)
  const list = (all: Earned[], acts: boolean) => <Table columns={[{ name: "Order" }, { name: "Time (UTC)", label: true }, { name: "State" }, ...(money ? [{ name: "Goods that count", num: true, label: true }] : []), { name: "Rate", num: true, label: true }, ...(money ? [{ name: "Earns", num: true, label: true }] : []), ...(acts ? [{ name: "" }] : [])]}
    rows={all.map((o) => { const name = `#${o.number ?? "?"}`; return { key: o.order, cells: [order ? <a key="o" href={order(o.order)}>{name}</a> : name, time(o.at), <span key="s"><Badge tone={STATE[o.state][1]}>{STATE[o.state][0]}</Badge>{o.readyAt && ["early", "unpaid"].includes(o.state) && <small className="soft"> until {day(o.readyAt)}{o.state === "unpaid" ? " at least" : ""}</small>}</span>,
      ...(money ? [sum(o.base, o.currency)] : []), o.state === "no-terms" || (o.step === 1 && !o.readyAt && !o.rate) ? "–" : percent(o.rate), ...(money ? [sum(o.amount, o.currency)] : []),
      ...(acts ? [<span key="a" className="people-acts"><Button path={path} body={{ do: "decide", code: e.code, items: [item(o, "approve")] }} label={o.state === "change" ? "Approve the change" : "Approve"} ask={o.state === "own" ? `The email on ${name} is this partner’s own. Approve ${sum(o.amount, o.currency)} all the same?` : o.state === "look" ? `${name} was partly paid back, or its payment went wrong. Did you look at it, and approve ${sum(o.amount, o.currency)}?` : undefined} />
        {" "}{o.state !== "change" && <Button path={path} body={{ do: "decide", code: e.code, items: [item(o, "leave")] }} label="Earns nothing" ask={`Decide that ${name} earns this partner nothing? This can’t be undone.`} />}</span>] : [])] } })} />
  return <>
    <Card title="Terms" icon="money">
      {e.terms.length === 0 ? <p>None yet, so no order earns anything.</p> : <Table columns={[{ name: "For orders from" }, { name: "Percentage", num: true, label: true }, { name: "Days to wait", num: true, label: true }, { name: "Written by", label: true }]} rows={e.terms.map((t) => ({ key: t.at, cells: [day(t.from), percent(t.rate), n(t.waitingDays), `${t.by}, ${time(t.at)}`] }))} />}
      {sets && <details open={e.terms.length === 0}><summary>{e.terms.length ? "Set new terms" : "Set the terms"}</summary><TermsForm path={path} code={e.code} today={new Date().toISOString().slice(0, 10)} /></details>}
      <p className="soft">Only what was agreed with the partner. The terms of the day of an order count, and terms are never changed: new ones stand beside the old ones.</p></Card>
    <Card title="To decide" icon="money">
      {todo.length === 0 ? <p>Nothing now.</p> : !order ? <Tiles list={TODO.map((s) => ({ name: STATE[s][0], value: n(todo.filter((o) => o.state === s).length) }))} /> : <>{approves && ready.length > 1 && <Button first path={path} body={{ do: "decide", code: e.code, items: ready.map((o) => item(o, "approve")) }} label={`Approve the ${n(ready.length)} that are ready`} ask={`Approve ${n(ready.length)} orders? Those that need a look are not in it.`} />}{list(todo, approves)}</>}
      {todo.length > 0 && !approves && <p role="note">You may not approve what partners earned. Somebody with that permission, and who sees amounts, does.</p>}
      <p className="soft">{until ? `Everything about orders is known until ${time(until)} (UTC). An order can be approved once its days to wait ended before then.` : "It isn’t known yet whether all orders are here, so nothing new can be approved."} When goods come back after an approval, a line that takes it off appears here.</p></Card>
    {money && <Card title="Approved, not in ERPNext yet" icon="money">
      {open.length === 0 ? <p>Nothing now.</p> : open.map((p) => <div key={p.currency}><p><b>{sum(p.amount, p.currency)}</b> from {p.lines === 1 ? "1 line" : `${n(p.lines)} lines`}</p>
        {p.amount < 0 ? <p className="soft">More came back than was approved since. It is taken off what comes next.</p> : approves && <HandOn path={path} code={e.code} pay={p} said={sum(p.amount, p.currency)} />}</div>)}
      <p className="soft">Write it into ERPNext first. ERPNext books and pays it, and its number goes here, so that nothing is paid twice.</p>
      {e.handed!.length > 0 && <Table columns={[{ name: "ERPNext’s number" }, { name: "Amount", num: true, label: true }, { name: "Handed on by", label: true }]} rows={e.handed!.map((h) => ({ key: h.reference, cells: [h.reference, sum(h.amount, h.currency), `${h.by}, ${time(h.at)}`] }))} />}</Card>}
    {order && rest.length > 0 && <details className="panel"><summary>The other orders of this code, and why nothing is to decide about them ({n(rest.length)})</summary>{list(rest, false)}</details>}
  </>
}
