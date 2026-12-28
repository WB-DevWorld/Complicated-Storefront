import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { z } from "zod"
import { Database, Rounds, type Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import { note, type Person, read, refuse } from "./store.js"
import { Away, call, erpnextOf, NotThisOne } from "./to-erpnext.js"

/**
 * A business's request for a trade account. It is kept here first and then given to the sales team in ERPNext, through
 * the Bridge's door for it (its trade_requests.py), as often as it takes. That door knows the shop's server by a login
 * that can do nothing else, and asks for no sign-in of the customer, so a request can go out long after they left.
 * ERPNext knows each request by its number: sent twice, or by the shop itself too, it is there once.
 */

// What the shop says: a copy of src/settings/trade.ts, compared by tests/trade.test.ts.
/** The Bridge's own limits. */
const TRADE_SHORT = 140, TRADE_LONG = 2000
const line = z.string().trim().min(1).max(TRADE_SHORT), long = z.string().trim().min(1).max(TRADE_LONG)
export const tradeDetails = z.object({
  request_id: z.uuid(),
  business_name: line, contact_name: line, phone: line.regex(/^[+\d][\d\s().-]{6,24}$/), town: line, region: line,
  tin: line, registration_number: z.string().trim().max(TRADE_SHORT), what_the_business_does: long, what_and_how_much: long,
})
const shop = z.string().regex(/^[a-z0-9-]+$/)
export const tradeAskSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("keep"), shop, request: tradeDetails.extend({ email: z.email().max(TRADE_SHORT), medusa_customer_id: z.string().regex(/^cus_\w{1,100}$/) }) }),
  z.object({ do: z.literal("look"), shop, request_id: z.uuid() }),
])
export type TradeAsk = z.infer<typeof tradeAskSchema>
/** "received": not tried yet. "waiting": tried, and tried again. "stopped": a person has to look at it. */
export type TradeState = "received" | "waiting" | "sent" | "stopped"
export type TradeTold = { state: TradeState; reference: string | null } | null

type Row = { id: number; shop: string; requestId: string; customer: string; details: Extract<TradeAsk, { do: "keep" }>["request"]; state: "waiting" | "sent" | "stopped"; reference: string | null; tries: number; tryAfter: Date; problem: string | null; createdAt: Date; updatedAt: Date }

/** After so many failures it waits for a person: about a day and a half. */
const MOST_TRIES = 16
const pauseOf = (tries: number) => Math.min(6 * 3600, 30 * 2 ** (tries - 1))
/** ERPNext's no to this very request rarely changes. Not the first one: when the same request arrives twice in one moment, the second is refused once. */
const MOST_REFUSED = 3
/** Many more than a sales team could read: beyond it somebody is filling the list on purpose. */
const MOST_OPEN = 1000
const PAGE = 50, EVERY = 5, AT_ONCE = 20
const receivedSchema = z.object({ received: z.literal(true), reference: z.string().min(1).max(140) })
const wayOf = (shop: string) => erpnextOf(shop, process.env.TRADE_LOGINS)

const byNumber = async (tx: Tx, shop: string, id: string) => { const [row] = await tx.query("select * from service.trade_requests where shop = $1 and request_id = $2", [shop, id]); return row && read<Row>(row) }
const stateOf = (r: Pick<Row, "state" | "tries">): TradeState => (r.state === "waiting" && !r.tries ? "received" : r.state)
/** For the history: names neither the business nor the person. */
const called = (id: string) => `trade request ${id.slice(0, 8)}`

@Injectable()
export class TradeRequests implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Rounds) private readonly rounds: Rounds, @Inject(Registry) private readonly registry: Registry) {}
  // Also without any login: what was kept before must not wait for ever unseen.
  onModuleInit() { this.rounds.every("service.trade", () => EVERY, () => this.sendDue()) }
  private in<T>(shop: string, work: (tx: Tx) => Promise<T>) { return this.registry.inShop(shop, "service", work) }
  private as<T>(work: (tx: Tx) => Promise<T>) { return this.db.as("service", work) }

  /** From the shop's server. The same request again changes nothing. */
  ask(ask: TradeAsk): Promise<{ request: TradeTold }> {
    return this.in(ask.shop, async (tx) => {
      const id = ask.do === "keep" ? ask.request.request_id : ask.request_id
      let r = await byNumber(tx, ask.shop, id)
      if (ask.do === "keep" && !r) {
        // Never a yes to something that could not go anywhere: the shop then sends it itself.
        if (!wayOf(ask.shop)) refuse("Trade requests of this shop are not passed on from here", 404)
        if ((await tx.query<{ n: number }>("select count(*)::int n from service.trade_requests where shop = $1 and state <> 'sent'", [ask.shop]))[0]!.n >= MOST_OPEN) refuse("Too many trade requests are waiting in this shop", 429)
        await tx.query("insert into service.trade_requests (shop, request_id, customer, details) values ($1, $2, $3, $4) on conflict (shop, request_id) do nothing", [ask.shop, id, ask.request.medusa_customer_id, JSON.stringify(ask.request)])
        r = await byNumber(tx, ask.shop, id)
      }
      if (ask.do === "keep" && r && r.customer !== ask.request.medusa_customer_id) refuse("This number belongs to another request", 409)
      return { request: r ? { state: stateOf(r), reference: r.reference } : null }
    })
  }

  /** Sends what is due, the oldest first. A shop whose ERPNext doesn't answer is left for the next round. One millisecond more: the column rounds to whole ones, so "now" can lie a little ahead there. */
  async sendDue() {
    const away: string[] = []
    for (let i = 0; i < AT_ONCE; i++) {
      const [row] = await this.as((tx) => tx.query("select * from service.trade_requests where state = 'waiting' and try_after <= now() + interval '1 millisecond' and shop <> all($1) order by try_after, id limit 1", [away]))
      if (!row) return
      const r = read<Row>(row)
      if (!(await this.send(r))) away.push(r.shop)
    }
  }
  /** No transaction is open while ERPNext thinks. When this stops before the answer is written down, the same number is sent again. */
  private async send(r: Row): Promise<boolean> {
    const to = wayOf(r.shop), tries = r.tries + 1
    let problem: string, most = MOST_TRIES, answered = false
    try {
      if (!to) throw new Away(0)
      const { reference } = await call(to, "trade_requests.receive", receivedSchema, { body: r.details })
      await this.as((tx) => tx.query("update service.trade_requests set state = 'sent', reference = $2, tries = $3, problem = null, updated_at = now() where id = $1 and state <> 'sent'", [r.id, reference, tries]))
      return true
    } catch (error) {
      if (error instanceof NotThisOne) { answered = true; problem = error.message; if (error.status === 417) most = MOST_REFUSED }
      else if (error instanceof Away) problem = !to ? "This server has no login to ERPNext for this shop's trade requests." : error.status === 401 || error.status === 403 ? `ERPNext doesn't let this server in (${error.status}).` : error.message
      else throw error
      const stops = tries >= most
      await this.as((tx) => tx.query("update service.trade_requests set state = $2, tries = $3, problem = $4, try_after = now() + make_interval(secs => $5), updated_at = now() where id = $1 and state = 'waiting'", [r.id, stops ? "stopped" : "waiting", tries, problem, pauseOf(tries)]))
      // ERPNext's words can repeat what the person typed, so only its status is logged.
      console.error(JSON.stringify({ event: stops ? "trade_request_stopped" : "trade_request_waits", storefront: r.shop, request: r.id, tries, ...(to ? { status: (error as NotThisOne | Away).status } : { reason: "no login" }) }))
      return answered
    }
  }

  // ---- For staff. The dashboard has checked that they may ----
  /** What needs a person first. No names here: those are on the request's own page. */
  list(shop: string, sought?: string) {
    const wanted = sought?.trim().toLowerCase()
    return this.in(shop, async (tx) => {
      const rows = await tx.query(`select request_id, state, reference, tries, created_at from service.trade_requests where shop = $1 and ($2::text is null or lower(details->>'email') = $2 or details->>'phone' = $2 or lower(reference) = $2 or starts_with(request_id::text, $2))
        order by array_position(array['stopped', 'waiting', 'sent'], state), id desc limit $3`, [shop, wanted || null, PAGE + 1])
      return { list: rows.slice(0, PAGE).map((x) => read<Row>(x)).map((r) => ({ id: r.requestId, state: stateOf(r), reference: r.reference, tries: r.tries, at: r.createdAt })), more: rows.length > PAGE }
    })
  }
  one(shop: string, id: string) {
    return this.in(shop, async (tx) => { const r = await byNumber(tx, shop, id); return { request: r ? { id: r.requestId, state: stateOf(r), reference: r.reference, tries: r.tries, next: r.state === "waiting" ? r.tryAfter : null, problem: r.problem, at: r.createdAt, details: r.details } : null } })
  }
  /** `remove`: the dashboard lets only the shop's owner do it. What ERPNext has already stays there. */
  act(shop: string, id: string, person: Person, what: "again" | "remove") {
    return this.in(shop, async (tx) => {
      const done = await tx.query(what === "remove" ? "delete from service.trade_requests where shop = $1 and request_id = $2 returning id"
        : "update service.trade_requests set state = 'waiting', tries = 0, problem = null, try_after = now(), updated_at = now() where shop = $1 and request_id = $2 and state <> 'sent' returning id", [shop, id])
      if (!done.length) {
        if (await byNumber(tx, shop, id)) refuse("ERPNext has this request already.", 409)
        refuse("There is no such request in this shop.", 404)
      }
      await note(tx, shop, person, "request", what === "remove" ? `Deleted ${called(id)}` : `Had ${called(id)} sent to ERPNext again`)
      return { done: true }
    })
  }
  /** For the shop's own copy of its data, oldest first. */
  all(shop: string) {
    return this.in(shop, async (tx) => (await tx.query("select * from service.trade_requests where shop = $1 order by id", [shop])).map((x) => read<Row>(x)).map((r) => {
      const { request_id, medusa_customer_id: _, ...details } = r.details
      return { number: request_id, state: stateOf(r), reference: r.reference, sent: r.createdAt, ...details }
    }))
  }
}
