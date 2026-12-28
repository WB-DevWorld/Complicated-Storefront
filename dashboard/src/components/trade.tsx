import type { PayloadRequest } from "payload"
import type { TradeState } from "@/settings/trade"
import { NotReached } from "../service"
import { keepsTrade, tradeOf, tradesOf } from "../trade"
import { Button } from "./request-actions"
import { Badge, Card, Facts, n, Table, type Tone } from "./work"

/** Businesses' requests for a trade account, on the page of customers' questions. The sales team reads and decides about them in ERPNext; here stands only whether they got there. */
const time = (at: string) => `${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(at))} UTC`
const STATE: Record<TradeState, [Tone, string]> = { received: ["part", "Received"], waiting: ["part", "Waiting, tried again by itself"], sent: ["on", "In ERPNext"], stopped: ["bad", "Not passed on: look at it"] }
const State = ({ of }: { of: TradeState }) => <Badge tone={STATE[of][0]}>{STATE[of][1]}</Badge>
/** Without an answer the rest of the page still shows. */
const orSaid = (page: Promise<React.ReactNode>) => page.catch((error: unknown) => { if (error instanceof NotReached) return <p role="alert">{error.message}</p>; throw error })

export function Trades({ req, shop, find, link }: { req: PayloadRequest; shop: number; find?: string; link: (id: string) => string }) {
  return keepsTrade() ? orSaid(list()) : null
  async function list() {
    const { list, more } = await tradesOf(req.payload, req.user, shop, find)
    return <Card title="Requests for trade prices">
      {list.length === 0 ? <p className="work-none">{find ? "No request fits." : "No business has asked yet."}</p>
        : <Table columns={[{ name: "Number" }, { name: "Came in", label: true }, { name: "Tries", num: true, label: true }, { name: "In ERPNext", label: true }, { name: "State" }]} rows={list.map((r) => ({ key: r.id, cells: [<a key="r" href={link(r.id)}>{r.id.slice(0, 8)}</a>, time(r.at), n(r.tries), r.reference ?? "–", <State key="s" of={r.state} />] }))} />}
      {more && <p className="soft">These are the first {n(list.length)}. Find others by email, phone or number.</p>}
      <p className="soft">The sales team reads and decides about them in ERPNext. Here stands whether they got there.</p>
    </Card>
  }
}
export function Trade({ req, shop, id, back }: { req: PayloadRequest; shop: number; id: string; back: string }) {
  return keepsTrade() ? orSaid(one()) : <p role="alert">There is no such request in this shop.</p>
  async function one() {
    const r = await tradeOf(req, shop, id)
    if (!r) return <p role="alert">There is no such request in this shop.</p>
    const path = `/shops/${shop}/trade/${r.id}`, d = r.details
    return <>
      <header className="work-head"><h2>Request for trade prices {r.id.slice(0, 8)}</h2><State of={r.state} /></header>
      {r.problem && <p className="warn" role="note">{r.problem}</p>}
      <Card title="The business"><Facts list={[["Business", d.business_name], ["Contact", d.contact_name], ["Email", d.email], ["Phone", d.phone], ["Town", d.town], ["Region", d.region], ["TIN", d.tin], ["Registration number", d.registration_number], ["What it does", d.what_the_business_does], ["What it would buy", d.what_and_how_much],
        ["Came in", time(r.at)], ["Tries", n(r.tries)], ["Next try", r.next && time(r.next)], ["Lead in ERPNext", r.reference]]} /></Card>
      {r.may && <div className="people-do">{r.state !== "sent" && <Button path={path} body={{ do: "again" }} label="Send it to ERPNext now" />}
        {r.remove && <Button path={path} body={{ do: "remove" }} label="Delete" ask={`Delete this request here? Nobody can bring it back.${r.state === "sent" ? " ERPNext keeps what it has: it is erased there by a person." : " The sales team never got it."}`} to={back} />}</div>}
    </>
  }
}
