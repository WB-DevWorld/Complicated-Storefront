import { Inject, Injectable } from "@nestjs/common"
import { createHash } from "node:crypto"
import { Engine } from "../engine/index.js"
import { type BusinessId, Database, Events, historyOf, newId, type Person, type PlaceId, refuse, type StoreId, type Tx, type Whom } from "../platform/index.js"
import { Ledger } from "../ledger/index.js"
import { Registry, Rights } from "../registry/index.js"
import { type Receiver, Whole } from "../sales/index.js"
import { lookAgain, partChanged } from "./events.js"
import { backOf, canComeBack, count, type LineRow, linesOf, lockOrder, neverSent, parcelsOut, type OrderRow, type ParcelRow, type PartRow, type Pieces, type RefundRow, type ReturnRow, type State } from "./rows.js"
import { type News, RETURN_DAYS, See } from "./see.js"
import { slice } from "./split.js"

export const VIEWS = ["all", "waiting", "ready", "sent", "delivered", "closed", "cancelled", "returns"] as const
export type View = (typeof VIEWS)[number]
export type Reason = "mind" | "faulty" | "wrong" | "damaged" | "other"
/** How the goods are, in the customer's words. `not_here`: they never came. */
export type Condition = "not_here" | "unopened" | "opened" | "damaged"
/** `key`: made by the page with the form. The same one again gives the first answer, and does nothing. */
type Pressed = { key?: string }
const PAGE = 25, history = historyOf("parts"), NONE = "There is no such part of an order here."
const iso = (d: Date | null) => d?.toISOString() ?? null

/** Amounts in whole minor units, tax inside. */
export type Short = { id: string; order: string; number: number | null; store: StoreId; place: PlaceId; currency: string; placedAt: string; state: State; goods: number; delivery: number; refunded: number; pieces: number; test: boolean }
export type Full = Short & { paidAt: string | null; sentAt: string | null; deliveredAt: string | null; closedAt: string | null; cancelledAt: string | null; deliveryBy: string | null; commission: number; held: string[]
  /** `left`: to be sent still. */ lines: { id: string; title: string; variant: string | null; pieces: number; total: number; tax: number; left: number }[]
  parcels: { id: string; lines: Pieces[]; carrier: string | null; tracking: string | null; state: "asked" | "sent" | "delivered" | "back" | "cancelled"; /** Somebody said so. Medusa may not know it yet. */ arrived: boolean; problem: string | null; at: string }[]
  returns: { id: string; lines: Pieces[]; reason: string; condition: string | null; note: string | null; state: ReturnRow["state"]; answer: string | null; at: string }[]
  refunds: { id: string; goods: number; delivery: number; lines: Pieces[]; why: RefundRow["why"]; state: RefundRow["state"]; problem: string | null; at: string }[]
  /** Only while goods may be on their way, there or back. Null too when Medusa doesn't answer. */ receiver: Receiver | null }
/** Who does it: a person by AccessLobby's number, a person as the dashboard names them, or null for a program. */
export type By = Person | string | null
/** What another area may know of a part. */
export type Fact = Short & { business: BusinessId; /** The store's. */ host: BusinessId; paidAt: string | null; deliveredAt: string | null; closedAt: string | null }
/** One line of an order for the reports. Whole minor units, without tax. */
export type SoldLine = { order: string; placedAt: string; currency: string; product: string | null; variant: string | null; title: string; pieces: number; goods: number; place: PlaceId; state: "waiting" | "paid" | "lost"; piecesReturned: number; refunded: number; /** Some of `refunded` was for the whole part, and is spread over its lines. */ spread?: true }

/**
 * What a seller and a store do with their parts of orders. Whoever calls has checked that the person may (`Rights`); `whom` says
 * which rows they reach. What Medusa has to do is asked of it with the change itself, and becomes a fact when the order
 * is read again (see.ts).
 */
@Injectable()
export class Parts {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Engine) private readonly engine: Engine, @Inject(Registry) private readonly registry: Registry, @Inject(Rights) private readonly rights: Rights, @Inject(Whole) private readonly whole: Whole, @Inject(See) private readonly look: See, @Inject(Ledger) private readonly ledger: Ledger) {}

  // ---- Looking ----

  /** `find`: the order's number as a customer says it, or Medusa's id of it. */
  list(whom: Whom, { view, page, find }: { view: View; page: number; find?: string }) {
    return this.db.within(whom, "parts", async (tx) => {
      const which = `($1::text is null or p.store = $1) and ($2::text is null or p.place = $2) and case $3 when 'all' then true when 'returns' then exists (select 1 from parts.returns r where r.part = p.id and r.state in ('asked', 'agreed', 'received')) else p.state = $3 end and ($4::text is null or p.order_id = $4 or p.number::text = $4)`, of = [whom.store ?? null, whom.place ?? null, view, find?.replace(/^#\s*/, "") || null]
      const rows = await tx.query<PartRow & Extra>(`select p.*, ${EXTRA} from parts.parts p where ${which} order by p.placed_at desc, p.id limit $5 offset $6`, [...of, PAGE, (page - 1) * PAGE]), [all] = await tx.query<{ n: number }>(`select count(*)::int n from parts.parts p where ${which}`, of)
      return { parts: rows.map(shortOf), count: all!.n, pages: Math.max(1, Math.ceil(all!.n / PAGE)) }
    })
  }

  async one(whom: Whom, id: string): Promise<Full> {
    const part = await this.db.looking(whom, "parts", async (tx) => {
      const [p] = await tx.query<PartRow & Extra>(`select p.*, ${EXTRA} from parts.parts p where p.id = $1`, [id])
      if (!p) return refuse(NONE, 404)
      const lines = await linesOf(tx, id), left = await this.left(tx, id, lines), by = <T extends object>(table: string) => tx.query<T>(`select * from parts.${table} where part = $1 order by ${table === "holds" ? "since" : "asked_at, id"}`, [id])
      const parcels = await by<ParcelRow>("parcels"), returns = await by<ReturnRow>("returns"), refunds = await by<RefundRow>("refunds"), holds = await by<{ why: string }>("holds")
      return { ...shortOf(p), paidAt: iso(p.paid_at), sentAt: iso(p.sent_at), deliveredAt: iso(p.delivered_at), closedAt: iso(p.closed_at), cancelledAt: iso(p.cancelled_at), deliveryBy: p.delivery_name, commission: p.division?.commission ?? 0, held: holds.map((h) => h.why),
        lines: lines.map((l) => ({ id: l.id, title: l.title, variant: l.variant, pieces: l.pieces, total: Number(l.total), tax: Number(l.tax), left: left.get(l.id)! })),
        parcels: parcels.map((x) => ({ id: x.id, lines: x.lines, carrier: x.carrier, tracking: x.tracking, state: x.cancelled_at ? "cancelled" as const : x.back_at ? "back" as const : x.delivered_at ? "delivered" as const : x.sent_at ? "sent" as const : "asked" as const, arrived: Boolean(x.arrived_at ?? x.delivered_at), problem: x.problem ?? x.back_why, at: iso(x.asked_at)! })),
        returns: returns.map((x) => ({ id: x.id, lines: x.lines, reason: x.reason, condition: x.condition, note: x.note, state: x.state, answer: x.answer, at: iso(x.asked_at)! })),
        refunds: refunds.map((x) => ({ id: x.id, goods: Number(x.goods), delivery: Number(x.delivery), lines: x.lines.map(({ line, pieces }) => ({ line, pieces })), why: x.why, state: x.state, problem: x.problem, at: iso(x.asked_at)! })) }
    })
    // Asked outside the transaction, and never kept.
    const receiver = ["ready", "sent", "delivered"].includes(part.state) ? await this.whole.receiver(part.order).catch(() => null) : null
    return { ...part, receiver }
  }

  /** Orders of a store that a person must look at: no part could be made, or the money doesn't fit. And for how many days goods of its new orders may come back. */
  troubles(whom: Whom & { store: StoreId }) {
    return this.db.within(whom, "parts", async (tx) => ({
      orders: await tx.query<Pick<OrderRow, "id" | "number" | "trouble">>("select id, number, trouble from parts.orders where store = $1 and trouble is not null order by placed_at desc limit 100", [whom.store]),
      refunds: (await tx.query<{ id: string; order: string; number: number | null; currency: string; amount: string }>(`select r.id, r.order_id as "order", o.number, o.currency, r.amount from parts.loose_refunds r join parts.orders o on o.id = r.order_id where r.store = $1 and r.settled_at is null order by r.at limit 100`, [whom.store])).map((r) => ({ ...r, amount: Number(r.amount) })),
      returnDays: (await tx.query<{ days: number }>("select return_days days from parts.rules where store = $1", [whom.store]))[0]?.days ?? RETURN_DAYS,
    }))
  }

  // ---- Sending ----

  /** Some or all pieces that are left went out. `from`: the asking area's own name for it. Asked again with the same one, it is the same parcel. */
  send(whom: Whom, id: string, person: By, x: { lines: Pieces[]; carrier: string | null; tracking: string | null; from?: string } & Pressed) {
    return this.once(whom, id, "send", x, async (tx, p) => {
      const [same] = x.from ? await tx.query<ParcelRow>("select * from parts.parcels where part = $1 and from_key = $2", [id, x.from]) : []
      if (same) return { parcel: same.id }
      if (p.state !== "ready") refuse(p.state === "waiting" ? "This order isn't paid yet" : "There is nothing left to send", 409)
      const lines = merged(x.lines), left = await this.left(tx, id, await linesOf(tx, id)), back = await tx.query<ParcelRow>("select * from parts.parcels where part = $1 and cancelled_at is null and back_at is not null order by back_at", [id]), returned = count(back.flatMap((b) => b.lines))
      fits(lines, left, "are left to be sent")
      let parcel = newId("pcl")
      if (lines.every((l) => l.pieces <= left.get(l.line)! - (returned.get(l.line) ?? 0)))
        await tx.query("insert into parts.parcels (id, part, business, host, store, place, lines, carrier, tracking, from_key) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)", [parcel, ...of(p), JSON.stringify(lines), x.carrier, x.tracking, x.from ?? null])
      else {
        // Medusa can't take a parcel back that was shipped, so the same one goes out once more, less what was cancelled meanwhile.
        const again = back.find((b) => { const now = b.lines.map((l) => ({ line: l.line, pieces: Math.min(l.pieces, left.get(l.line)!) })).filter((l) => l.pieces > 0); return now.length === lines.length && now.every((l) => lines.some((y) => y.line === l.line && y.pieces === l.pieces)) }) ?? refuse("Some of this came back. Send each parcel that came back again as it was, and the rest apart", 409)
        parcel = again.id
        await tx.query("update parts.parcels set lines = $2, carrier = $3, tracking = $4, from_key = $5, sent_at = now(), arrived_at = null, back_at = null, back_why = null where id = $1", [parcel, JSON.stringify(lines), x.carrier, x.tracking, x.from ?? null])
        await this.look.progress(tx, p, await linesOf(tx, id), { changed: new Set(), trouble: null })
      }
      await this.want(tx, p, { id: parcel, lines, tracking: x.tracking, delivered: false })
      await this.note(tx, p, person, "Sent goods of")
      return { parcel }
    })
  }

  /** A parcel arrived, at the carrier's time if that is known. From then on the days to send goods back count. */
  async arrived(whom: Whom, parcel: string, person: By, at = new Date()) {
    if (at.getTime() > Date.now() + 60_000) refuse("That is in the future")
    return this.at(whom, await this.partOf(whom, "parcels", parcel), async (tx, p) => {
      const x = await parcelNow(tx, parcel)
      if (x.cancelled_at || x.back_at) refuse(x.back_at ? "This parcel came back" : "This parcel was cancelled", 409)
      if (x.arrived_at || x.delivered_at) return { done: true }
      await tx.query("update parts.parcels set arrived_at = $2 where id = $1", [parcel, at])
      await this.want(tx, p, { id: parcel, lines: x.lines, tracking: x.tracking, delivered: true })
      await this.note(tx, p, person, "Said that a parcel arrived, of")
      return { done: true }
    })
  }
  /** It couldn't be handed over and is with the seller again: its pieces can be sent once more, or cancelled. */
  async cameBack(whom: Whom, parcel: string, person: By, why: string) {
    return this.at(whom, await this.partOf(whom, "parcels", parcel), async (tx, p, news) => {
      const x = await parcelNow(tx, parcel)
      if (x.cancelled_at || x.arrived_at || x.delivered_at) refuse(x.cancelled_at ? "This parcel was cancelled" : "This parcel arrived. Write down a return instead", 409)
      if (x.back_at) return { done: true }
      if (!x.medusa) refuse("This parcel is still being written down. Try again in a minute", 409)
      await tx.query("update parts.parcels set back_at = now(), back_why = $2 where id = $1", [parcel, why])
      await this.look.progress(tx, p, await linesOf(tx, p.id), news)
      await this.note(tx, p, person, "Took back a parcel that couldn't be handed over, of")
      return { done: true }
    })
  }
  private want(tx: Tx, p: PartRow, { id, ...facts }: { id: string; lines: Pieces[]; tracking: string | null; delivered: boolean }) {
    return this.engine.want(tx, { kind: "parcel", id, business: p.business, about: p.order_id, facts: { order: p.order_id, option: p.delivery_option, ...facts } })
  }

  // ---- Goods that come back ----

  /** The customer wants to send goods back. The seller's money waits from here on. */
  askReturn(whom: Whom, id: string, person: By, x: { lines: Pieces[]; reason: Reason; condition?: Condition; note?: string } & Pressed) {
    return this.once(whom, id, "return", x, async (tx, p) => {
      if (p.state !== "sent" && p.state !== "delivered") refuse(p.state === "closed" ? "The days to send goods back are over" : "Nothing of it was sent yet", 409)
      if (p.delivered_at && Date.now() > p.delivered_at.getTime() + p.return_days * 86_400_000) refuse("The days to send goods back are over", 409)
      const lines = merged(x.lines), all = await linesOf(tx, id)
      fits(lines, await canComeBack(tx, id, all), "can come back")
      const number = newId("rtn")
      await tx.query("insert into parts.returns (id, part, business, host, store, place, lines, reason, condition, note) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)", [number, ...of(p), JSON.stringify(lines), x.reason, x.condition ?? null, x.note || null])
      await this.look.returning(tx, p)
      await this.note(tx, p, person, "Wrote down a return of")
      return { return: number }
    })
  }
  /** `refuse` needs an answer for the customer. */
  async decideReturn(whom: Whom, id: string, person: By, x: { to: "agree" | "refuse" | "withdraw"; answer: string | null }) {
    if (x.to === "refuse" && !x.answer) refuse("Write why, for the customer")
    return this.at(whom, await this.partOf(whom, "returns", id), async (tx, p) => {
      const to = { agree: "agreed", refuse: "refused", withdraw: "withdrawn" }[x.to]
      const [done] = await tx.query("update parts.returns set state = $2, answer = $3, decided_at = now(), ended_at = case when $2 <> 'agreed' then now() end where id = $1 and (state = 'asked' or (state = 'agreed' and $2 = 'withdrawn')) returning id", [id, to, x.answer])
      if (!done) refuse("This return was decided already", 409)
      await this.look.returning(tx, p)
      await this.note(tx, p, person, { agree: "Agreed to a return of", refuse: "Refused a return of", withdraw: "Took back a return of" }[x.to])
      return { done: true }
    })
  }
  /** The goods are back. Their price goes back too, and what was paid for delivery if `delivery` says so. */
  async receivedReturn(whom: Whom, id: string, person: By, { delivery }: { delivery: boolean }) {
    return this.at(whom, await this.partOf(whom, "returns", id), async (tx, p, news) => {
      const [r] = await tx.query<ReturnRow>("update parts.returns set state = 'received', received_at = coalesce(received_at, now()) where id = $1 and (state = 'agreed' or (state = 'received' and not exists (select 1 from parts.refunds where return_id = $1 and state <> 'refused'))) returning *", [id])
      if (!r) return refuse("Agree to this return first", 409)
      const refund = await this.payBack(whom, tx, p, { lines: r.lines, delivery: delivery ? "all" : 0, why: "return", return: id })
      // Goods that cost nothing, or whose price went back before.
      if (!refund) { await tx.query("update parts.returns set state = 'settled', ended_at = now() where id = $1", [id]); await this.look.returning(tx, p); news.changed.add(p.id) }
      await this.note(tx, p, person, "Received a return of")
      return { refund }
    })
  }

  // ---- Money that goes back ----

  /** Part of the price as goodwill, tax inside, in whole minor units. The customer keeps the goods. */
  refund(whom: Whom, id: string, person: By, x: { goods: number; delivery: number } & Pressed) {
    return this.once(whom, id, "refund", x, async (tx, p) => {
      const refund = await this.payBack(whom, tx, p, { goods: x.goods, delivery: x.delivery, why: "goodwill" }) ?? refuse("Say how much goes back")
      await this.note(tx, p, person, "Paid back some of")
      return { refund }
    })
  }
  /** These pieces can't be sent, or aren't wanted any more. Without `lines`: everything that is left. The delivery goes back when nothing of the part was sent. */
  cancel(whom: Whom, id: string, person: By, { lines, key }: { lines?: Pieces[] } & Pressed = {}) {
    return this.once(whom, id, "cancel", { lines, key }, async (tx, p, news) => {
      if (p.state !== "ready") refuse(p.state === "waiting" ? "This order isn't paid yet. Cancel it in Medusa" : "There is nothing left to send", 409)
      const all = await linesOf(tx, id), left = await this.left(tx, id, all), gone = lines ? merged(lines) : [...left].filter(([, n]) => n > 0).map(([line, pieces]) => ({ line, pieces }))
      if (!gone.length) refuse("There is nothing left to send", 409)
      fits(gone, left, "are left to be sent")
      const sent = await parcelsOut(tx, id), nothing = !sent.length && all.every((l) => left.get(l.id) === (gone.find((g) => g.line === l.id)?.pieces ?? 0))
      const refund = await this.payBack(whom, tx, p, { lines: gone, delivery: nothing ? "all" : 0, why: "not-sent" })
      if (!refund) { if (!nothing) refuse("These pieces cost nothing. Send the rest and leave them", 409); await this.look.cancel(tx, p, news) }
      await this.note(tx, p, person, "Cancelled goods of")
      return { refund }
    })
  }

  /** Whose money a person paid back in Medusa itself. */
  claim(whom: Whom, loose: string, id: string, person: By) {
    return this.at(whom, id, async (tx, p, news) => {
      const [r] = await tx.query<{ id: string; amount: string; at: Date }>("update parts.loose_refunds set settled_at = now() where id = $1 and order_id = $2 and settled_at is null returning id, amount, at", [loose, p.order_id])
      if (!r) return refuse("There is no such refund in this order", 404)
      if (!(await this.look.byHand(tx, p, { id: r.id, amount: Number(r.amount), at: r.at.toISOString() }, news))) refuse("This part came to less than that", 409)
      await this.events.say(tx, lookAgain, { order: p.order_id })
      await this.note(tx, p, person, "Counted a refund for")
      return { done: true }
    })
  }

  // ---- For other areas, such as `sellers`. They have checked who asks. ----

  async part(id: string, tx?: Tx): Promise<Fact | null> {
    const read = async (t: Tx) => (await t.query<PartRow & Extra>(`select p.*, ${EXTRA} from parts.parts p where p.id = $1`, [id]))[0], p = await (tx ? this.db.inside(tx, "parts", read) : this.db.as("parts", read))
    return p ? factOf(p) : null
  }
  /** Every part of one order, of whichever store. */
  ofOrder(order: string, tx?: Tx): Promise<Fact[]> {
    const read = async (t: Tx) => (await t.query<PartRow & Extra>(`select p.*, ${EXTRA} from parts.parts p where p.order_id = $1 order by p.id`, [order])).map(factOf)
    return tx ? this.db.inside(tx, "parts", read) : this.db.as("parts", read)
  }
  /** Returns that a customer has asked for and nobody has decided yet. */
  returnsAsked(id: string, tx: Tx): Promise<{ id: string; at: Date }[]> { return this.db.inside(tx, "parts", (t) => t.query("select id, asked_at at from parts.returns where part = $1 and state = 'asked' order by asked_at, id", [id])) }
  /** Whether a customer who is signed in with this email bought it. The order is asked, and nothing is kept. */
  async boughtBy(id: string, email: string) { const p = await this.part(id); return p ? this.whole.boughtBy(p.order, email) : false }
  /** Whom to write to about this part. Asked of Medusa each time, and never kept. Null: the order has no email. */
  async emailOf(id: string) { const p = await this.part(id); return p && this.whole.emailOf(p.order) }
  /** What was decided in a dispute goes back to the customer: from the goods first, then from the delivery. With the caller's own change. */
  settle(tx: Tx, id: string, amount: number, person: By) {
    return this.db.inside(tx, "parts", async (t) => {
      const p = await this.locked(t, id) ?? refuse(NONE, 404), goods = Math.min(amount, Number(p.goods) - (await backOf(t, id)).goods)
      const refund = await this.payBack(null, t, p, { goods, delivery: amount - goods, why: "dispute" }) ?? refuse("Say how much goes back")
      await this.events.say(t, partChanged, { part: id }); await this.note(t, p, person, "Paid back after a dispute some of")
      return { refund }
    })
  }
  /** Its money waits while a dispute is open. Each reason counts apart. With the caller's own change, or not at all. */
  hold(tx: Tx, id: string, why: string, on: boolean) {
    return this.db.inside(tx, "parts", async (t) => this.look.hold(t, (await this.locked(t, id)) ?? refuse(NONE, 404), why, on))
  }

  setReturnDays(whom: { business: BusinessId; store: StoreId }, person: By, days: number) {
    return this.db.within(whom, "parts", async (tx) => {
      await tx.query("insert into parts.rules (store, business, return_days) values ($1, $2, $3) on conflict (store) do update set return_days = excluded.return_days", [whom.store, whom.business, days])
      await history.note(tx, (await this.registry.store(whom.store, tx))!.key, await this.named(tx, person), "parts", `Goods may come back for ${days} days`)
      return { done: true }
    })
  }

  // ---- For the reports ----

  /** What was sold in a store or by a seller, line by line, by the time the order was placed. Tests are left out. */
  sold(x: { store: StoreId; place?: PlaceId; from: Date; before: Date }): Promise<SoldLine[]> {
    return this.db.as("parts", async (tx) => {
      const parts = await tx.query<PartRow>("select p.* from parts.parts p where p.store = $1 and ($2::text is null or p.place = $2) and p.placed_at >= $3 and p.placed_at < $4 and not p.test order by p.placed_at, p.id", [x.store, x.place ?? null, x.from, x.before]), ids = parts.map((p) => p.id)
      const lines = await tx.query<LineRow>("select * from parts.lines where part = any($1) order by id", [ids]), refunds = await tx.query<RefundRow>("select * from parts.refunds where part = any($1) and state = 'done'", [ids])
      return parts.flatMap((p) => {
        const own = lines.filter((l) => l.part === p.id), back = refunds.filter((r) => r.part === p.id), named = back.flatMap((r) => r.lines), all = own.reduce((n, l) => n + Number(l.total), 0)
        const loose = back.reduce((n, r) => n + Number(r.goods) - r.lines.reduce((m, l) => m + l.amount, 0), 0)
        let before = 0
        return own.map((l): SoldLine => {
          const total = Number(l.total), tax = Number(l.tax), mine = named.filter((r) => r.line === l.id), gross = Math.min(total, mine.reduce((n, r) => n + r.amount, 0) + slice(loose, all, before, total)); before += total
          return { order: p.order_id, placedAt: iso(p.placed_at)!, currency: p.currency, product: l.product, variant: l.variant, title: l.title, pieces: l.pieces, goods: total - tax, place: p.place, state: p.paid_at ? "paid" : p.state === "cancelled" ? "lost" : "waiting",
            piecesReturned: mine.reduce((n, r) => n + r.pieces, 0), refunded: gross - slice(tax, total, 0, gross), ...(loose ? { spread: true as const } : {}) }
        })
      })
    })
  }
  /** Every order that was known then has its parts, or a trouble. Null: never read yet. */
  async completeUntil(): Promise<Date | null> { return (await this.db.as("parts", (tx) => tx.query<{ at: Date | null }>("select complete_at at from parts.reach")))[0]?.at ?? null }

  // ---- Inside ----

  /** Opens a part for a change. What reads the order in the same moment waits. */
  private at<T>(whom: Whom, id: string, work: (tx: Tx, p: PartRow, news: News) => Promise<T>): Promise<T> {
    return this.db.within(whom, "parts", async (tx) => {
      const p = await this.locked(tx, id) ?? refuse(NONE, 404), news: News = { changed: new Set([id]), trouble: null }, result = await work(tx, p, news)
      for (const part of news.changed) await this.events.say(tx, partChanged, { part })
      return result
    })
  }
  /** The same for a form of a page, which a customer or a seller may send twice. */
  private once<T extends object>(whom: Whom, id: string, what: string, { key, ...asked }: Pressed & Record<string, unknown>, work: (tx: Tx, p: PartRow, news: News) => Promise<T>): Promise<T> {
    return this.at(whom, id, async (tx, p, news) => {
      if (!key) return work(tx, p, news)
      const print = createHash("sha256").update(JSON.stringify([what, asked])).digest("hex"), [had] = await tx.query<{ print: string; answer: T }>("select print, answer from parts.presses where part = $1 and key = $2", [id, key])
      if (had) { news.changed.clear(); return had.print === print ? had.answer : refuse("This form was sent before with something else in it. Load the page again", 409) }
      const answer = await work(tx, p, news)
      await tx.query("insert into parts.presses (part, business, host, store, place, key, print, answer) values ($1, $2, $3, $4, $5, $6, $7, $8)", [...of(p), key, print, JSON.stringify(answer)])
      return answer
    })
  }
  private async locked(tx: Tx, id: string) {
    const [is] = await tx.query<{ order_id: string }>("select order_id from parts.parts where id = $1", [id])
    if (!is) return null
    await lockOrder(tx, is.order_id)
    return (await tx.query<PartRow>("select * from parts.parts where id = $1", [id]))[0]!
  }
  private partOf(whom: Whom, table: "parcels" | "returns", id: string) {
    return this.db.within(whom, "parts", async (tx) => (await tx.query<{ part: string }>(`select part from parts.${table} where id = $1`, [id]))[0]?.part ?? refuse(NONE, 404))
  }
  /** What readers of the history call them. */
  private async named(tx: Tx, by: By) { return typeof by === "string" ? { id: null, name: await this.rights.called(by, tx) } : by }
  private async note(tx: Tx, p: PartRow, person: By, words: string) { await history.note(tx, (await this.registry.store(p.store, tx))!.key, await this.named(tx, person), "parts", `${words} order ${p.number ?? p.order_id}`) }

  /** Pieces of each line that nobody has sent or paid back yet. */
  private async left(tx: Tx, id: string, lines: LineRow[]) {
    const gone = count((await parcelsOut(tx, id)).flatMap((x) => x.lines)), never = await neverSent(tx, id)
    return new Map(lines.map((l) => [l.id, Math.max(0, l.pieces - (gone.get(l.id) ?? 0) - (never.get(l.id) ?? 0))]))
  }

  /**
   * A seller pays back only money that is still theirs to give. After a payout it would be the platform's loss, and a
   * seller could take it twice with a customer they know. The store may always.
   */
  private async mayPayBack(tx: Tx, p: PartRow) {
    if (p.state === "closed") refuse("This order is closed. Ask the store to pay this back", 409)
    await this.ledger.still(tx, p.place)
    const open = await tx.query<PartRow>("select p.* from parts.parts p where p.place = $1 and exists (select 1 from parts.refunds r where r.part = p.id and r.state = 'asked')", [p.place])
    const wanted = []
    for (const x of open) wanted.push({ part: x.id, ...untaxed(x, await backOf(tx, x.id)) })
    if (!(await this.ledger.bears(tx, p.place, wanted))) refuse("Your balance here doesn't cover this. Ask the store to pay it back", 409)
  }

  /** Asks Medusa to pay back. Never more than is left of the part. Null when that is nothing. `whom`: who wants it, or null when the store or the platform decided. */
  private async payBack(whom: Whom | null, tx: Tx, p: PartRow, x: { lines?: Pieces[]; goods?: number; delivery: number | "all"; why: RefundRow["why"]; return?: string }) {
    if (!p.paid_at) refuse("This order isn't paid yet", 409)
    const had = await backOf(tx, p.id), left = { goods: Number(p.goods) - had.goods, delivery: Number(p.delivery) - had.delivery }, delivery = x.delivery === "all" ? left.delivery : x.delivery
    let goods = x.goods ?? 0
    const lines: RefundRow["lines"] = []
    if (x.lines) {
      const all = await linesOf(tx, p.id), before = (await tx.query<RefundRow>("select lines from parts.refunds where part = $1 and state <> 'refused'", [p.id])).flatMap((r) => r.lines)
      for (const { line, pieces } of x.lines) {
        const l = all.find((y) => y.id === line)!, amount = Math.min(left.goods - goods, slice(Number(l.total), l.pieces, before.filter((b) => b.line === line).reduce((n, b) => n + b.pieces, 0), pieces))
        lines.push({ line, pieces, amount }); goods += amount
      }
    }
    if (goods > left.goods || delivery > left.delivery) refuse("That is more than is left to pay back", 409)
    if (goods + delivery === 0) return null
    const id = newId("rfd")
    await tx.query("insert into parts.refunds (id, part, business, host, store, place, goods, delivery, lines, why, return_id) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)", [id, ...of(p), goods, delivery, JSON.stringify(lines), x.why, x.return ?? null])
    if (whom && p.business !== p.host && (whom.place || whom.business !== p.host)) await this.mayPayBack(tx, p)
    // No payout takes this money while it is on its way back.
    await this.look.refunding(tx, p)
    // What came back left Medusa's shelf already.
    const returned = count((await tx.query<ParcelRow>("select lines from parts.parcels where part = $1 and back_at is not null", [p.id])).flatMap((b) => b.lines))
    const never = x.why === "not-sent" ? [...await neverSent(tx, p.id)].map(([line, pieces]) => ({ line, pieces: pieces - (returned.get(line) ?? 0) })).filter((n) => n.pieces > 0 && lines.some((l) => l.line === n.line)) : []
    await this.engine.want(tx, { kind: "refund", id, business: p.business, about: p.order_id, facts: { order: p.order_id, currency: p.currency, minor: goods + delivery, never } })
    return id
  }

  // ---- The dashboard's history ----
  history() { return this.db.as("parts", (tx) => history.waiting(tx)) }
  taken(ids: string[]) { return this.db.as("parts", (tx) => history.taken(tx, ids)) }
}

/** What went back, with its tax apart: in slices, as the ledger hears it. */
const untaxed = (p: PartRow, back: { goods: number; delivery: number }) => {
  const goods = slice(Number(p.goods_tax), Number(p.goods), 0, back.goods), delivery = slice(Number(p.delivery_tax), Number(p.delivery), 0, back.delivery)
  return { goods: back.goods - goods, delivery: back.delivery - delivery, tax: goods + delivery }
}
const of = (p: PartRow) => [p.id, p.business, p.host, p.store, p.place]
type Extra = { back: string; count: number }
const EXTRA = `(select coalesce(sum(r.goods + r.delivery), 0) from parts.refunds r where r.part = p.id and r.state = 'done') back, (select sum(l.pieces)::int from parts.lines l where l.part = p.id) count`
const shortOf = (p: PartRow & Extra): Short => ({ id: p.id, order: p.order_id, number: p.number, store: p.store, place: p.place, currency: p.currency, placedAt: iso(p.placed_at)!, state: p.state, goods: Number(p.goods), delivery: Number(p.delivery), refunded: Number(p.back), pieces: p.count, test: p.test })
const factOf = (p: PartRow & Extra): Fact => ({ ...shortOf(p), business: p.business, host: p.host, paidAt: iso(p.paid_at), deliveredAt: iso(p.delivered_at), closedAt: iso(p.closed_at) })
const parcelNow = async (tx: Tx, id: string) => (await tx.query<ParcelRow>("select * from parts.parcels where id = $1", [id]))[0]!
const merged = (lines: Pieces[]) => [...count(lines)].map(([line, pieces]) => ({ line, pieces }))
function fits(asked: Pieces[], there: Map<string, number>, words: string) {
  if (!asked.length) refuse("Say which goods")
  for (const { line, pieces } of asked) {
    const n = there.get(line)
    if (n === undefined) refuse("This isn't a line of this part", 404)
    if (pieces > n!) refuse(`Only ${n} pieces ${words}`, 409)
  }
}
