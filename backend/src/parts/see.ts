import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { engineDone, engineRefused } from "../engine/index.js"
import { type Division, Ledger, orderPaid, partClosed, partDelivered, partHeld, partRefunded } from "../ledger/index.js"
import { Database, Events, newId, Refused, Rounds, type Tx } from "../platform/index.js"
import type { Store } from "../registry/index.js"
import { orderChanged, Whole, type WholeOrder } from "../sales/index.js"
import { Accounts, feesOf } from "./accounts.js"
import { lookAgain, partChanged } from "./events.js"
import { backOf, count, type LineRow, linesOf, lockOrder, neverSent, parcelsOut, type OrderRow, type ParcelRow, type PartRow, type RefundRow } from "./rows.js"
import { amountsOf, chargeOf, type Share, shares, slice } from "./split.js"
import { byPlace, NeedsPerson, Whose } from "./whose.js"

/** What reading an order brought: parts that are different now, and what a person must look at. */
export type News = { changed: Set<string>; trouble: string | null }
/** What a payment that we divided is called at Paystack. */
export const REFERENCE = "core-"
export const RETURN_DAYS = 14
/** Seconds between two rounds. This area does nothing without it. */
const seconds = () => Number(process.env.PARTS_SECONDS) || 0
/** Milliseconds in which the news of a new order has surely reached us, however many come at once. */
const TOLD_WITHIN = 600_000

/**
 * Reads an order from Medusa and brings our rows in line with it. This is the only way in which a payment, a parcel or
 * a refund becomes a fact here: also after our own wish, we believe Medusa and not the answer to the wish. Reading the
 * same order again changes nothing and says nothing.
 */
@Injectable()
export class See implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Rounds) private readonly rounds: Rounds, @Inject(Whole) private readonly whole: Whole,
    @Inject(Whose) private readonly whose: Whose, @Inject(Ledger) private readonly ledger: Ledger, @Inject(Accounts) private readonly accounts: Accounts) {}

  onModuleInit() {
    const look = async (tx: Tx, order: string) => { if (seconds() > 0) await this.see(tx, order) }
    this.whole.wanted = () => seconds() > 0
    this.events.onAsking(orderChanged, "parts", "see-order", {
      ask: async ({ order }) => (seconds() > 0 ? this.whole.copy(order) : null),
      keep: async (tx, { order }, copy) => { if (seconds() > 0) await this.see(tx, order, copy) },
    })
    this.events.on(lookAgain, "parts", "look-again", (tx, { order }) => look(tx, order))
    // The answer to a wish only says that it is time to read the order again.
    this.events.on(engineDone, "parts", "engine-done", async (tx, { kind, about }) => { if (kind === "parcel" || kind === "refund") await look(tx, about) })
    this.events.on(engineRefused, "parts", "engine-refused", (tx, x) => this.refused(tx, x))
    this.rounds.every("parts.earlier", seconds, () => this.earlier())
    this.rounds.every("parts.open", seconds, () => this.open())
    this.rounds.every("parts.close", seconds, () => this.close())
  }

  /**
   * Orders that nobody told us of, such as those from before this area was switched on. The newest wait for a later round:
   * we are told of them, and when thousands come at once they may still stand in line. Asked for here too, each would be read twice.
   */
  private async earlier() {
    const until = new Date(Date.now() - TOLD_WITHIN)
    for (;;) {
      const [at] = await this.db.as("parts", (tx) => tx.query<{ placedAt: string; id: string }>(`select placed_at as "placedAt", id from parts.reach where id is not null`)), some = await this.whole.after(at ?? null, until, 200), last = some.at(-1)
      await this.db.as("parts", async (tx) => {
        const had = new Set((await tx.query<{ id: string }>("select id from parts.orders where id = any($1)", [some.map((o) => o.id)])).map((o) => o.id))
        for (const { id } of some) if (!had.has(id)) await this.events.say(tx, lookAgain, { order: id })
        if (last) await tx.query("insert into parts.reach (placed_at, id) values ($1, $2) on conflict (the_one) do update set placed_at = excluded.placed_at, id = excluded.id", [last.placedAt, last.id])
        else await tx.query("insert into parts.reach (complete_at) values ($1) on conflict (the_one) do update set complete_at = excluded.complete_at", [until])
      })
      if (!last) return
    }
  }

  /** What Medusa doesn't tell of: goods that somebody sent there by hand. The orders that wait longest come first. */
  private async open() {
    await this.db.as("parts", async (tx) => {
      const some = await tx.query<{ id: string }>(`update parts.orders set seen_at = now() where id in (select o.id from parts.orders o where o.seen_at < now() - make_interval(secs => $1) and o.placed_at > now() - interval '180 days'
        and (exists (select 1 from parts.parts p where p.order_id = o.id and p.state in ('waiting', 'ready', 'sent', 'delivered')) or not exists (select 1 from parts.parts p where p.order_id = o.id)) order by o.seen_at limit 100) returning id`, [seconds()])
      for (const { id } of some) await this.events.say(tx, lookAgain, { order: id })
    })
  }

  /** The time to send goods back is over, and nothing is open: the seller's money is free. */
  private async close() {
    await this.db.as("parts", async (tx) => {
      const over = await tx.query<PartRow>(`update parts.parts p set state = 'closed', closed_at = now() where p.state = 'delivered' and p.delivered_at + make_interval(days => p.return_days) <= now()
        and not exists (select 1 from parts.holds h where h.part = p.id) and not exists (select 1 from parts.refunds r where r.part = p.id and r.state = 'asked') returning p.id, p.division`)
      for (const { id, division } of over) { if (division) await this.events.say(tx, partClosed, { part: id, at: new Date().toISOString() }); await this.events.say(tx, partChanged, { part: id }) }
      // Payments that were begun and never became an order.
      await tx.query("delete from parts.quotes where order_id is null and asked_at < now() - interval '90 days'")
      await tx.query("delete from parts.presses where at < now() - interval '30 days'")
      await tx.query("update parts.returns set note = null where note is not null and ended_at < now() - interval '180 days'")
    })
  }

  /** Medusa won't do what was asked. The pieces are free to be sent again, and the money counts as not paid back. */
  private async refused(tx: Tx, { kind, id, about, why }: { kind: string; id: string; about: string; why: string }) {
    if (kind === "refund") await lockOrder(tx, about)
    const [row] = kind === "parcel" ? await tx.query<{ part: string }>("update parts.parcels set problem = $2, cancelled_at = case when medusa is null then coalesce(cancelled_at, now()) else cancelled_at end where id = $1 returning part", [id, why])
      : kind === "refund" ? await tx.query<{ part: string }>("update parts.refunds set problem = $2, state = 'refused' where id = $1 and state = 'asked' returning part", [id, why]) : []
    if (!row) return
    const [p] = await tx.query<PartRow>("select * from parts.parts where id = $1", [row.part])
    if (kind === "refund") await this.refunding(tx, p!)
    await this.events.say(tx, partChanged, { part: row.part })
  }

  /** `copy`: what `sales` was just told of a new order. Used only the first time, when there is nothing newer here that it could undo. */
  async see(tx: Tx, id: string, copy: WholeOrder | null = null): Promise<void> {
    // The lock first, so that the newer answer of Medusa is always written last.
    await lockOrder(tx, id)
    const o = copy && !(await tx.query("select 1 from parts.orders where id = $1", [id])).length ? copy : await this.whole.order(id)
    if (!o) return
    const store = await this.whose.store(o.channel, o.shop, tx)
    if (!store || !o.lines.length) return
    let [order] = await tx.query<OrderRow>("select * from parts.orders where id = $1", [id])
    if (!order || !(await tx.query("select 1 from parts.parts where order_id = $1 limit 1", [id])).length) {
      const whole = chargeOf([...o.lines, ...o.deliveries], o.currency)
      ;[order] = await tx.query<OrderRow>(`insert into parts.orders (id, number, store, business, currency, total, test, placed_at) values ($1, $2, $3, $4, $5, $6, $7, $8)
        on conflict (id) do update set total = excluded.total, test = excluded.test, trouble = null returning *`, [id, o.number, store.id, store.business, o.currency, whole, isTest(o), o.placedAt])
      try { await this.divide(tx, order!, o, store) } catch (error) {
        // The ledger refuses too: real money, for one, before it is allowed there.
        if (!(error instanceof NeedsPerson || error instanceof Refused)) throw error
        return this.trouble(tx, id, error instanceof Refused ? error.words : error.message)
      }
    }
    await tx.query("update parts.orders set seen_at = clock_timestamp(), test = $2 where id = $1", [id, isTest(o)])
    await tx.query("update parts.parts set test = $2 where order_id = $1 and test <> $2", [id, isTest(o)])
    const news: News = { changed: new Set(), trouble: null }, parts = await tx.query<PartRow>("select * from parts.parts where order_id = $1 order by id", [id]), lines = await tx.query<LineRow>("select * from parts.lines where part = any($1)", [parts.map((p) => p.id)])
    if (o.lines.length !== lines.length || o.lines.some((l) => lines.find((x) => x.id === l.id)?.pieces !== l.pieces)) news.trouble ??= "The order was changed in Medusa after it was placed. Its parts are still those of the first day"
    await this.money(tx, order!, o, parts, news)
    await this.parcels(tx, o, parts, lines, news)
    await this.refunds(tx, order!, o, parts, news)
    // Worked out anew each time, so it goes away once it is put right.
    await this.trouble(tx, id, news.trouble)
    for (const part of news.changed) await this.events.say(tx, partChanged, { part })
  }

  private async trouble(tx: Tx, id: string, words: string | null) {
    const [fresh] = await tx.query("update parts.orders set trouble = $2, seen_at = clock_timestamp() where id = $1 and trouble is distinct from $2 returning id", [id, words])
    if (fresh && words) console.error(JSON.stringify({ event: "order_needs_a_person", order: id }))
  }

  private async divide(tx: Tx, order: OrderRow, o: WholeOrder, store: Store) {
    const all = byPlace(shares(await this.whose.leaves(store, o.lines, o.deliveries, tx), Number(order.total), o.currency)), places = [...all.keys()], facts = await this.whose.facts(places, o.placedAt.slice(0, 10), tx)
    const parts = places.map((place) => ({ id: newId("prt"), place, business: facts.get(place)!.business, own: all.get(place)!, ...amountsOf(all.get(place)!) })), references = o.payments.flatMap((p) => (p.reference?.startsWith(REFERENCE) ? [p.reference.slice(REFERENCE.length)] : []))
    let division: Division | null = null
    if (references.length) {
      const [quote] = await tx.query<{ division: Division }>("update parts.quotes set order_id = $2 where id::text = any($1) and (order_id is null or order_id = $2) returning division", [references, o.id])
      // The payment that was made is the one that was divided. If it fits another basket, somebody must look at the money.
      const same = (d: Division) => d.store === store.id && d.amount === Number(order.total) && d.currency === o.currency && d.parts.length === parts.length && parts.every((p) => d.parts.some((q) => q.place === p.place && q.gross === p.total))
      if (!quote || !same(quote.division)) throw new NeedsPerson("The payment was divided for another basket than this order")
      division = quote.division
      for (const p of parts) p.id = division.parts.find((q) => q.place === p.place)!.part
    } else if (Number(order.total) > 0) {
      const fees = feesOf((await this.accounts.of(store.id, places, { currency: o.currency, test: order.test, at: new Date(o.placedAt) }, tx)).fee, parts.map((p) => p.total), o.currency)
      // We divided nothing at Paystack, whatever would have been right.
      division = await this.ledger.divide({ store: store.id, business: store.business, currency: o.currency, test: order.test, account: null, parts: parts.map(({ id, place, business, goods, delivery, tax }, i) => ({ part: id, place, business, goods, delivery, tax, terms: facts.get(place)!.terms, fee: fees[i]!, account: null })) })
    }
    await tx.query("update parts.orders set division = $2 where id = $1", [o.id, division && JSON.stringify(division)])
    const [rule] = await tx.query<{ return_days: number }>("select return_days from parts.rules where store = $1", [store.id])
    for (const p of parts) {
      const sum = (kind: Share["kind"], what: "total" | "tax") => p.own.filter((s) => s.kind === kind).reduce((x, s) => x + s[what], 0), of = [p.business, store.business, store.id, p.place]
      const ways = o.deliveries.filter((d) => p.own.some((s) => s.id === d.id))
      await tx.query(`insert into parts.parts (id, business, host, store, place, order_id, number, currency, placed_at, goods, goods_tax, delivery, delivery_tax, delivery_option, delivery_name, division, return_days, test) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
        [p.id, ...of, o.id, o.number, o.currency, o.placedAt, sum("goods", "total"), sum("goods", "tax"), sum("delivery", "total"), sum("delivery", "tax"), ways[0]?.option ?? null, ways.map((d) => d.name).join(", ") || null, division && JSON.stringify(division.parts.find((d) => d.part === p.id)), rule?.return_days ?? RETURN_DAYS, order.test])
      for (const s of p.own) {
        const l = o.lines.find((x) => x.id === s.id)
        if (l) await tx.query("insert into parts.lines (id, part, business, host, store, place, product, variant, title, pieces, total, tax) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)", [l.id, p.id, ...of, l.product, l.variant, l.title, l.pieces, s.total, s.tax])
      }
    }
  }

  /** An order is paid when all of it is. A part of the money belongs to no seller yet. */
  private async money(tx: Tx, order: OrderRow, o: WholeOrder, parts: PartRow[], news: News) {
    const paid = o.payments.reduce((all, p) => all + p.paid, 0)
    if (!order.paid_at && paid >= Number(order.total) && (paid > 0 || !o.cancelled)) {
      const by = o.payments.toSorted((a, b) => b.paid - a.paid)[0], at = by?.at ?? new Date().toISOString()
      await tx.query("update parts.orders set paid_at = $2 where id = $1", [o.id, at])
      await tx.query("update parts.parts set paid_at = $2, state = case when state = 'waiting' then 'ready' else state end where order_id = $1", [o.id, at])
      for (const p of parts) { p.paid_at = new Date(at); if (p.state === "waiting") p.state = "ready"; news.changed.add(p.id) }
      if (paid > Number(order.total)) news.trouble ??= "The customer paid more than the order costs"
      const [now] = await tx.query<OrderRow>("select * from parts.orders where id = $1", [o.id])
      if (now?.division) await this.events.say(tx, orderPaid, { order: o.id, number: o.number, reference: by?.reference ?? null, paidAt: new Date(at).toISOString(), division: now.division })
    }
    if (o.cancelled && !order.cancelled_at) {
      await tx.query("update parts.orders set cancelled_at = now() where id = $1", [o.id])
      for (const p of parts) if (["waiting", "ready"].includes(p.state)) await this.cancel(tx, p, news)
    }
  }
  async cancel(tx: Tx, p: PartRow, news: News) {
    await tx.query("update parts.parts set state = 'cancelled', cancelled_at = now() where id = $1", [p.id]); p.state = "cancelled"; news.changed.add(p.id)
  }

  private async parcels(tx: Tx, o: WholeOrder, parts: PartRow[], lines: LineRow[], news: News) {
    for (const f of o.parcels) for (const p of parts) {
      const own = f.lines.filter((l) => lines.some((x) => x.id === l.line && x.part === p.id))
      if (!own.length) continue
      // Asked for by us, or made by hand in Medusa. One made there can hold goods of several sellers, and each gets its own row.
      const [was] = await tx.query<ParcelRow>("select * from parts.parcels where part = $1 and (medusa = $2 or id = $3) for update", [p.id, f.id, f.mark])
      if (was && was.medusa === f.id && Boolean(was.sent_at) === Boolean(f.sentAt) && Boolean(was.delivered_at) === Boolean(f.deliveredAt) && Boolean(was.cancelled_at) === f.cancelled) continue
      if (was) await tx.query("update parts.parcels set medusa = $2, sent_at = coalesce(sent_at, $3), delivered_at = case when $4::timestamptz is not null then coalesce(arrived_at, $4) end, cancelled_at = case when $5 then coalesce(cancelled_at, now()) end, problem = null where id = $1", [was.id, f.id, f.sentAt, f.deliveredAt, f.cancelled])
      else await tx.query("insert into parts.parcels (id, part, business, host, store, place, lines, medusa, sent_at, delivered_at, cancelled_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, case when $11 then now() end)", [newId("pcl"), p.id, p.business, p.host, p.store, p.place, JSON.stringify(own), f.id, f.sentAt, f.deliveredAt, f.cancelled])
      news.changed.add(p.id)
    }
    for (const p of parts) if (["ready", "sent", "delivered"].includes(p.state)) await this.progress(tx, p, lines.filter((l) => l.part === p.id), news)
  }

  /** How far a part has come follows from its parcels alone, so a parcel that is taken back takes the part back too. */
  async progress(tx: Tx, p: PartRow, lines: LineRow[], news: News) {
    const parcels = await parcelsOut(tx, p.id), never = await neverSent(tx, p.id)
    const all = (which: ParcelRow[]) => { const n = count(which.flatMap((x) => x.lines)); return which.length > 0 && lines.every((l) => (n.get(l.id) ?? 0) + (never.get(l.id) ?? 0) >= l.pieces) }
    const sent = parcels.filter((x) => x.sent_at || x.delivered_at), there = parcels.filter((x) => x.delivered_at)
    const last = (dates: (Date | null)[]) => new Date(Math.max(...dates.map((d) => d?.getTime() ?? 0)))
    const state = all(there) ? "delivered" : all(sent) ? "sent" : "ready"
    if (state === p.state) return
    const at = state === "delivered" ? last(there.map((x) => x.delivered_at)) : null
    await tx.query("update parts.parts set state = $2, sent_at = case when $2 = 'ready' then null else coalesce(sent_at, $3) end, delivered_at = $4 where id = $1", [p.id, state, sent.length ? last(sent.map((x) => x.sent_at ?? x.delivered_at)) : null, at])
    p.state = state; news.changed.add(p.id)
    if (at && p.division) await this.events.say(tx, partDelivered, { part: p.id, at: at.toISOString() })
  }

  private async refunds(tx: Tx, order: OrderRow, o: WholeOrder, parts: PartRow[], news: News) {
    for (const r of o.payments.flatMap((p) => p.refunds)) {
      const [own] = await tx.query<RefundRow>("select * from parts.refunds where id = $1 or medusa = $2 for update", [r.key, r.id])
      if (own?.state === "done") continue
      if (own) {
        const p = parts.find((x) => x.id === own.part)
        if (!p || Number(own.goods) + Number(own.delivery) !== r.amount) { news.trouble ??= "Medusa paid back another amount than was asked for"; continue }
        await this.done(tx, p, own, r, news)
      } else if (parts.length === 1) await this.byHand(tx, parts[0]!, r, news)
      else {
        await tx.query("insert into parts.loose_refunds (id, order_id, business, store, amount, at) values ($1, $2, $3, $4, $5, $6) on conflict do nothing", [r.id, o.id, order.business, order.store, r.amount, r.at])
        news.trouble ??= "Money was paid back in Medusa itself. Say which seller's it is"
      }
    }
  }

  /** Paid back in Medusa itself: for the goods first, and for the delivery only when the goods are all paid back. False when it is more than is left. */
  async byHand(tx: Tx, p: PartRow, r: { id: string; amount: number; at: string }, news: News) {
    const had = await backOf(tx, p.id), goods = Math.min(r.amount, Number(p.goods) - had.goods), delivery = r.amount - goods
    if (delivery > Number(p.delivery) - had.delivery) { news.trouble ??= "More was paid back than this seller's part came to"; return false }
    const [row] = await tx.query<RefundRow>("insert into parts.refunds (id, part, business, host, store, place, goods, delivery, why, medusa) values ($1, $2, $3, $4, $5, $6, $7, $8, 'medusa', $9) returning *", [newId("rfd"), p.id, p.business, p.host, p.store, p.place, goods, delivery, r.id])
    await this.done(tx, p, row!, r, news)
    return true
  }

  private async done(tx: Tx, p: PartRow, own: RefundRow, r: { id: string; at: string }, news: News) {
    // The tax goes back in slices, so that all refunds together hold exactly the tax of the part.
    const had = await backOf(tx, p.id, "done"), goods = Number(own.goods), delivery = Number(own.delivery), at = new Date(r.at).toISOString()
    const tax = { goods: slice(Number(p.goods_tax), Number(p.goods), had.goods, goods), delivery: slice(Number(p.delivery_tax), Number(p.delivery), had.delivery, delivery) }
    await tx.query("update parts.refunds set state = 'done', medusa = $2, done_at = $3, tax = $4, problem = null where id = $1", [own.id, r.id, at, tax.goods + tax.delivery])
    news.changed.add(p.id)
    if (p.division) await this.events.say(tx, partRefunded, { refund: r.id, part: p.id, amount: goods + delivery, goods: goods - tax.goods, delivery: delivery - tax.delivery, tax: tax.goods + tax.delivery, at })
    if (own.return_id) {
      const [ended] = await tx.query("update parts.returns set state = 'settled', ended_at = now() where id = $1 and state = 'received' returning id", [own.return_id])
      if (ended) await this.returning(tx, p)
    }
    await this.refunding(tx, p)
    // Everything was paid back before anything was sent: there is nothing left to do.
    if (p.state === "ready") {
      const lines = await linesOf(tx, p.id), never = await neverSent(tx, p.id), parcels = await parcelsOut(tx, p.id)
      if (!parcels.length && lines.every((l) => (never.get(l.id) ?? 0) >= l.pieces)) await this.cancel(tx, p, news)
      else await this.progress(tx, p, lines, news)
    }
  }

  /** The money waits for as long as goods may be on their way back. */
  async returning(tx: Tx, p: PartRow) { await this.hold(tx, p, "return", (await tx.query("select 1 from parts.returns where part = $1 and state in ('asked', 'agreed', 'received') limit 1", [p.id])).length > 0) }

  /** And for as long as money is on its way back to the customer. */
  async refunding(tx: Tx, p: PartRow) { await this.hold(tx, p, "refund", (await tx.query("select 1 from parts.refunds where part = $1 and state = 'asked' limit 1", [p.id])).length > 0) }

  /** Puts a reason to wait on a part's money, or takes it away. The ledger hears only of the first and the last. */
  async hold(tx: Tx, p: PartRow, why: string, on: boolean) {
    const had = (await tx.query("select why from parts.holds where part = $1", [p.id])).length
    if (on) await tx.query("insert into parts.holds (part, business, host, store, place, why) values ($1, $2, $3, $4, $5, $6) on conflict do nothing", [p.id, p.business, p.host, p.store, p.place, why])
    else await tx.query("delete from parts.holds where part = $1 and why = $2", [p.id, why])
    const now = (await tx.query("select why from parts.holds where part = $1", [p.id])).length
    if (p.division && Boolean(had) !== Boolean(now)) await this.events.say(tx, partHeld, { part: p.id, held: now > 0, why, at: new Date().toISOString() })
  }
}

/** Nothing counts as real money unless Paystack says so. */
const isTest = (o: WholeOrder) => o.payments.every((p) => p.mode !== "live")
