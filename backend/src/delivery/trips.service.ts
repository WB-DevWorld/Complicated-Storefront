import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { type By, type Full, partChanged, Parts } from "../parts/index.js"
import { type BusinessId, Database, decimalsOf, Events, historyOf, minorOf, newId, type PlaceId, refuse, Refused, Rounds, type StoreId, type Tx, type Whom } from "../platform/index.js"
import { Registry, Rights } from "../registry/index.js"
import { Whole } from "../sales/index.js"
import { tripDue } from "./events.js"
import { ENDED, Hq, HqNo, type HqRecord, type Status } from "./hq.js"
import { named } from "./named.js"

type Pieces = { line: string; pieces: number }
type TripRow = { id: string; part: string; order_id: string; number: number | null; business: BusinessId; host: BusinessId; store: StoreId; place: PlaceId; channel: string; pickup: boolean; lines: Pieces[]; currency: string; charged: string; state: "asked" | "booked" | "cancelling" | "ended"; quote: string | null; hash: string | null; cost: string | null; record: string | null; differs: string[]; trouble: string | null; asked_at: Date; booked_at: Date | null; ended_at: Date | null; tries: number }
type GroupRow = { trip: string; id: string; lines: Pieces[]; status: Status | null; at: Date | null; attention: boolean; parcel: string | null; ended_at: Date | null }
/** Amounts in whole minor units. `at` beside a status: when it happened, as the carrier says. That is the proof of an arrival; one that a person wrote down is only their word, and has no trip that says so. */
export type Trip = { id: string; part: string; order: string; number: number | null; store: StoreId; place: PlaceId; pickup: boolean; lines: Pieces[]; state: TripRow["state"]; currency: string; charged: number; cost: number | null; differs: string[]; trouble: string | null; askedAt: string; bookedAt: string | null; endedAt: string | null
  groups: { id: string; lines: Pieces[]; status: Status | null; at: string | null; attention: boolean; parcel: string | null }[] }
export const VIEWS = ["all", "open", "trouble"] as const

const PAGE = 25, history = historyOf("delivery"), iso = (d: Date | null) => d?.toISOString() ?? null
/** Seconds between two looks at the carrier. This area books nothing without it. */
const seconds = () => Number(process.env.DELIVERY_SECONDS) || 0
const whomOf = (t: { business: BusinessId; place: PlaceId }): Whom => ({ business: t.business, place: t.place })
const textOf = (minor: number, currency: string) => (minor / 10 ** decimalsOf(currency)).toFixed(decimalsOf(currency))
const countOf = (all: Pieces[]) => all.reduce((m, l) => m.set(l.line, (m.get(l.line) ?? 0) + l.pieces), new Map<string, number>())
const WHY: Record<string, string> = { outside_area: "the address is outside the area", no_offer: "there is no offer for it", needs_staff_quote: "its price has to be worked out by a person", missing_product_facts: "its weight or size is missing", product_unknown: "the product isn't known there" }

/**
 * The trips that the Delivery Engine makes with a part's goods. Booking has two steps, a price and then its acceptance,
 * and what the first gave is kept before the second, so that a crash never books twice. After that HQ is asked what
 * became of it. `parts` hears of goods that left, arrived or came back, and decides what follows.
 */
@Injectable()
export class Trips implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Rounds) private readonly rounds: Rounds, @Inject(Registry) private readonly registry: Registry, @Inject(Rights) private readonly rights: Rights,
    @Inject(Parts) private readonly parts: Parts, @Inject(Whole) private readonly whole: Whole, @Inject(Hq) private readonly hq: Hq) {}

  onModuleInit() {
    this.events.on(partChanged, "delivery", "part-changed", async (tx, { part }) => { if (seconds() > 0) await this.news(tx, part) })
    this.events.on(tripDue, "delivery", "trip-due", (tx, { trip }) => this.next(tx, trip))
    this.rounds.every("delivery.follow", seconds, () => this.follow())
  }

  // ---- Looking ----

  list(whom: Whom, { view, page, part }: { view: (typeof VIEWS)[number]; page: number; part?: string }) {
    return this.db.within(whom, "delivery", async (tx) => {
      const which = `($1::text is null or t.part = $1) and case $2 when 'open' then t.state <> 'ended' when 'trouble' then t.trouble is not null or exists (select 1 from delivery.groups g where g.trip = t.id and g.attention) else true end`, of = [part ?? null, view]
      const rows = await tx.query<TripRow>(`select t.* from delivery.trips t where ${which} order by t.asked_at desc, t.id limit $3 offset $4`, [...of, PAGE, (page - 1) * PAGE]), [all] = await tx.query<{ n: number }>(`select count(*)::int n from delivery.trips t where ${which}`, of)
      const groups = await tx.query<GroupRow>("select * from delivery.groups where trip = any($1) order by id", [rows.map((r) => r.id)])
      return { trips: rows.map((t): Trip => ({ id: t.id, part: t.part, order: t.order_id, number: t.number, store: t.store, place: t.place, pickup: t.pickup, lines: t.lines, state: t.state, currency: t.currency, charged: Number(t.charged), cost: t.cost === null ? null : Number(t.cost), differs: t.differs, trouble: t.trouble, askedAt: iso(t.asked_at)!, bookedAt: iso(t.booked_at), endedAt: iso(t.ended_at),
        groups: groups.filter((g) => g.trip === t.id).map((g) => ({ id: g.id, lines: g.lines, status: g.status, at: iso(g.at), attention: g.attention, parcel: g.parcel })) })), count: all!.n, pages: Math.max(1, Math.ceil(all!.n / PAGE)) }
    })
  }
  carriers(whom: Whom) { return this.db.within(whom, "delivery", async (tx) => ({ carriers: await tx.query<{ place: PlaceId; channel: string }>("select place, channel from delivery.carriers where channel is not null order by place") })) }

  // ---- What people do ----

  /** Whether the Delivery Engine carries this seller's goods, under HQ's name for the store. The store decides. Null: the seller does it. */
  setCarrier(whom: Whom & { store: StoreId }, place: PlaceId, person: By, channel: string | null) {
    return this.db.within(whom, "delivery", async (tx) => {
      const p = await this.registry.place(place, tx)
      if (!p || p.store !== whom.store || p.host !== whom.business) return refuse("There is no such seller place", 404)
      if (channel && (await this.registry.nameOf(p.business, "erpnext", "company", tx))) refuse("ERPNext sends this company's goods already", 409)
      await tx.query("insert into delivery.carriers (place, business, host, store, channel) values ($1, $2, $3, $4, $5) on conflict (place) do update set channel = excluded.channel", [place, p.business, p.host, p.store, channel])
      await history.note(tx, (await this.registry.store(p.store, tx))!.key, await named(this.rights, tx, person), "delivery", channel ? `The Delivery Engine carries the goods of ${p.name}` : `${p.name} sends its goods itself`)
      return { done: true }
    })
  }

  /** Books what is left of a part and is on no trip, also what came back. */
  async book(whom: Whom, part: string, person: By) {
    if (!(seconds() > 0)) refuse("Booking with the Delivery Engine isn't switched on", 409)
    return this.db.within(whom, "delivery", async (tx) => {
      const full = await this.parts.one(whom, part)
      if (full.state !== "ready") refuse(full.state === "waiting" ? "This order isn't paid yet" : "There is nothing left to send", 409)
      const trips = await this.begin(tx, full)
      if (!trips) return refuse("The seller sends these goods itself", 409)
      if (!trips.length) refuse("Everything that is left is booked already", 409)
      await this.note(tx, full, person, "Booked a delivery for")
      return { trips }
    })
  }
  /** After somebody put right what stood in `trouble`. */
  again(whom: Whom, id: string, person: By) {
    return this.db.within(whom, "delivery", async (tx) => {
      const t = await this.one(tx, id)
      if (t.state === "ended") refuse("This trip is over", 409)
      await tx.query("update delivery.trips set trouble = null, tries = 0, look_at = now() where id = $1", [id])
      if (t.state !== "booked") await this.events.say(tx, tripDue, { trip: id })
      await this.note(tx, { ...t, order: t.order_id }, person, "Tried a delivery again for")
      return { done: true }
    })
  }
  /** Only while the carrier hasn't got the goods. What it has comes back or arrives. */
  cancel(whom: Whom, id: string, person: By) {
    return this.db.within(whom, "delivery", async (tx) => {
      const t = await this.one(tx, id)
      if (t.state === "ended") refuse("This trip is over", 409)
      if (!(await this.stop(tx, t))) refuse("The carrier has the goods already", 409)
      await this.note(tx, { ...t, order: t.order_id }, person, "Cancelled a delivery for")
      return { done: true }
    })
  }

  // ---- Booking ----

  private async news(tx: Tx, part: string) {
    const is = await this.parts.part(part, tx)
    if (!is) return
    const trips = await tx.query<TripRow>("select * from delivery.trips where part = $1", [part]), open = trips.filter((t) => t.state !== "ended")
    if (is.state === "cancelled") { for (const t of open) await this.stop(tx, t); return }
    if (is.state === "ready" && !trips.length) return void await this.begin(tx, () => this.parts.one(whomOf(is), part), is)
    if (is.state !== "ready" || !open.length) return
    const { lines } = await this.parts.one(whomOf(is), part), left = new Map(lines.map((l) => [l.id, l.left])), waits = countOf(await this.waiting(tx, part))
    if ([...waits].some(([line, n]) => n > (left.get(line) ?? 0))) await tx.query("update delivery.trips set trouble = 'Some of these goods were cancelled or sent by hand after this was booked. Cancel this trip and book the rest again' where id = any($1) and state <> 'ended' and not exists (select 1 from delivery.groups g where g.trip = trips.id and g.parcel is not null)", [open.map((t) => t.id)])
  }
  /** Pieces that are on a trip and that no carrier has yet. */
  private async waiting(tx: Tx, part: string) {
    return (await tx.query<{ lines: Pieces[] }>(`select t.lines from delivery.trips t where t.part = $1 and t.state <> 'ended' and not exists (select 1 from delivery.groups g where g.trip = t.id)
      union all select g.lines from delivery.groups g join delivery.trips t on t.id = g.trip where t.part = $1 and t.state <> 'ended' and g.parcel is null and g.ended_at is null`, [part])).flatMap((r) => r.lines)
  }

  /** Null when the seller sends its goods itself. */
  private async begin(tx: Tx, of: Full | (() => Promise<Full>), at: { id: string; place: PlaceId } = of as Full): Promise<string[] | null> {
    await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`delivery part ${at.id}`])
    const [by] = await tx.query<{ channel: string | null; business: BusinessId; host: BusinessId }>("select channel, business, host from delivery.carriers where place = $1", [at.place])
    if (!by?.channel) return null
    const p = typeof of === "function" ? await of() : of, waits = countOf(await this.waiting(tx, p.id)), first = !(await tx.query("select 1 from delivery.trips where part = $1 and booked_at is not null", [p.id])).length
    const left = new Map(p.lines.map((l) => [l.id, l.left])), free = new Map([...left].map(([line, n]) => [line, Math.max(0, n - (waits.get(line) ?? 0))])), loads: Pieces[][] = []
    const take = (lines: Pieces[]) => { if (lines.length && lines.every((l) => l.pieces <= free.get(l.line)!)) { for (const l of lines) free.set(l.line, free.get(l.line)! - l.pieces); loads.push(lines) } }
    // `parts` lets a parcel that came back go out again only as it was, less what was cancelled. So each gets its own trip.
    for (const b of p.parcels.filter((x) => x.state === "back")) take(b.lines.map((l) => ({ line: l.line, pieces: Math.min(l.pieces, left.get(l.line) ?? 0) })).filter((l) => l.pieces > 0))
    take([...free].filter(([, n]) => n > 0).map(([line, pieces]) => ({ line, pieces })))
    const ids: string[] = []
    for (const lines of loads) {
      const id = newId("dlv")
      // The customer paid for one delivery, whatever it takes to make it.
      await tx.query("insert into delivery.trips (id, part, order_id, number, business, host, store, place, channel, pickup, lines, currency, charged) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)",
        [id, p.id, p.order, p.number, by.business, by.host, p.store, p.place, by.channel, /^pick up\b/i.test(p.deliveryBy ?? ""), JSON.stringify(lines), p.currency, first && !ids.length ? p.delivery : 0])
      await this.events.say(tx, tripDue, { trip: id }); ids.push(id)
    }
    return ids
  }

  /** One step of a trip. When HQ is away this throws, and the job comes again. */
  private async next(tx: Tx, id: string) {
    const [t] = await tx.query<TripRow>("select * from delivery.trips where id = $1 for update", [id])
    if (!t || t.trouble) return
    try {
      if (t.state === "asked") await (t.quote ? this.confirm(tx, t) : this.quote(tx, t))
      else if (t.state === "cancelling") await this.callOff(tx, t)
    } catch (error) {
      if (!(error instanceof HqNo)) throw error
      // It forgot our price, for instance after it was moved. A new one is asked for, but not for ever.
      if (error.code === "quote_unknown" && t.state === "asked" && t.tries < 3) {
        await tx.query("delete from delivery.groups where trip = $1", [id])
        await tx.query("update delivery.trips set quote = null, hash = null, cost = null, tries = tries + 1 where id = $1", [id])
        return void await this.events.say(tx, tripDue, { trip: id })
      }
      await this.trouble(tx, id, `The Delivery Engine refused it (${error.code})`)
    }
  }

  private async quote(tx: Tx, t: TripRow) {
    const [codes, full] = await Promise.all([this.whole.codes(t.order_id), this.parts.one(whomOf(t), t.part)]), title = new Map(full.lines.map((l) => [l.id, l.title])), to = full.receiver
    if (full.state !== "ready") return this.trouble(tx, t.id, "There is nothing left to send. Cancel this trip")
    // Medusa didn't answer, or has no address. The first passes.
    if (!to) throw new Error("Medusa doesn't say where the goods go")
    if (!to.country) return this.trouble(tx, t.id, "The order has no country to send to")
    const nameless = t.lines.filter((l) => !codes.get(l.line))
    if (nameless.length) return this.trouble(tx, t.id, `No product code for: ${nameless.map((l) => title.get(l.line) ?? l.line).join(", ")}`)
    // The place alone decides the price. The name, phone and street stay here until HQ can keep them for its rider.
    const q = await this.hq.quote({ channel: t.channel, currency: t.currency, destination: { country: to.country, ...(to.region ? { region: to.region } : {}), ...(to.town ? { town: to.town } : {}) },
      lines: t.lines.map((l) => ({ line_key: l.line, product_code: codes.get(l.line)!, quantity: l.pieces, fulfilment_choice: t.pickup ? "store_pickup" : "delivery" })) })
    if (!q.payable) return this.trouble(tx, t.id, `The Delivery Engine can't carry it: ${(q.unpriced_lines ?? []).map((l) => `${title.get(l.line_key) ?? l.line_key}, because ${WHY[l.reason] ?? l.reason}`).join("; ") || "it gave no reason"}`)
    const keys = q.groups.flatMap((g) => g.line_keys)
    if (keys.length !== t.lines.length || !t.lines.every((l) => keys.includes(l.line))) return this.trouble(tx, t.id, "The Delivery Engine's answer doesn't hold exactly these goods")
    for (const g of q.groups) await tx.query("insert into delivery.groups (trip, id, business, host, store, place, lines) values ($1, $2, $3, $4, $5, $6, $7)", [t.id, g.group_id, t.business, t.host, t.store, t.place, JSON.stringify(t.lines.filter((l) => g.line_keys.includes(l.line)))])
    await tx.query("update delivery.trips set quote = $2, hash = $3, cost = $4 where id = $1", [t.id, q.quote_id, q.cart_hash, q.total.currency === t.currency ? minorOf(q.total.amount, t.currency) : null])
    await this.events.say(tx, tripDue, { trip: t.id })
  }

  private async confirm(tx: Tx, t: TripRow) {
    const c = await this.hq.confirm(t.quote!, { channel: t.channel, store_order_id: t.id, charged_total: { amount: textOf(Number(t.charged), t.currency), currency: t.currency }, cart_hash: t.hash! })
    // Nobody pays for a second trip, so its price always differs.
    const again = (await tx.query("select 1 from delivery.trips where part = $1 and id <> $2 and booked_at is not null", [t.part, t.id])).length > 0
    await tx.query("update delivery.trips set state = 'booked', record = $2, differs = $3, booked_at = now(), look_at = now(), tries = 0 where id = $1", [t.id, c.record_id, c.mismatches.filter((m) => !(again && m === "amount_differs"))])
  }

  /** False when the carrier has everything of it already. */
  private async stop(tx: Tx, t: TripRow) {
    const groups = await tx.query<GroupRow>("select * from delivery.groups where trip = $1 for update", [t.id])
    if (groups.length && !groups.some((g) => !g.parcel && !g.ended_at)) return false
    // Without a price nothing was said to anybody. With one, HQ may have it on record though we never heard the answer.
    if (!t.quote) await tx.query("update delivery.trips set state = 'ended', ended_at = now(), trouble = null where id = $1", [t.id])
    else { await tx.query("update delivery.trips set state = 'cancelling', trouble = null where id = $1", [t.id]); await this.events.say(tx, tripDue, { trip: t.id }) }
    return true
  }
  private async callOff(tx: Tx, t: TripRow) {
    const there = await this.hq.record(t.channel, t.id), groups = await tx.query<GroupRow>("select * from delivery.groups where trip = $1 and parcel is null and ended_at is null", [t.id])
    let over = !there
    if (there) for (const g of groups) {
      const now = there.groups_status.find((s) => s.group_id === g.id)?.status
      // What left meanwhile is on its way, and following it goes on.
      if (now && now !== "packed" && now !== "ready_for_collection") continue
      await this.hq.say(there.record_id, { event_id: `${t.id}:${g.id}:cancelled`, group_id: g.id, status: "cancelled", at: new Date().toISOString(), note: "The goods were cancelled in the shop" })
    }
    else await tx.query("update delivery.groups set status = 'cancelled', at = now(), ended_at = now() where trip = $1 and ended_at is null", [t.id])
    // Its own word at once, not in the next round: a page that saw "booked" in between would believe it, and stop looking.
    if (there) {
      const after = (await this.hq.record(t.channel, t.id))?.groups_status ?? []
      for (const g of groups) { const x = after.find((s) => s.group_id === g.id); if (x?.status === "cancelled") await tx.query("update delivery.groups set status = 'cancelled', at = now(), attention = attention or $3, ended_at = now() where trip = $1 and id = $2", [t.id, g.id, Boolean(x.needs_attention)]) }
      over = !(await tx.query("select 1 from delivery.groups where trip = $1 and ended_at is null", [t.id])).length
    }
    await tx.query("update delivery.trips set state = $2, record = coalesce(record, $3), booked_at = case when $3::text is null then booked_at else coalesce(booked_at, now()) end, ended_at = case when $2 = 'ended' then now() end, look_at = now() where id = $1", [t.id, over ? "ended" : "booked", there?.record_id ?? null])
  }

  // ---- Following ----

  /** HQ tells nobody by itself, so it is asked. A trip that is over is still looked at for a week, because HQ may hear something that doesn't fit. */
  private async follow() {
    const due = await this.db.as("delivery", (tx) => tx.query<{ id: string }>(`select id from delivery.trips where booked_at > now() - interval '90 days' and look_at <= now() and (state = 'booked' or (state = 'ended' and ended_at > now() - interval '7 days')) order by look_at, id limit 200`))
    for (const { id } of due) {
      try { await this.look(id) } catch (error) {
        // Away for one is away for all. They are asked again in the next round.
        return void console.error(JSON.stringify({ event: "delivery_not_followed", reason: (error as Error).message }))
      }
    }
  }
  private async look(id: string) {
    const read = () => this.db.as("delivery", async (tx) => ({ t: (await tx.query<TripRow>("select * from delivery.trips where id = $1", [id]))[0]!, groups: await tx.query<GroupRow>("select * from delivery.groups where trip = $1 order by id", [id]) }))
    const { t, groups } = await read(), problems: string[] = []
    let record: HqRecord | null = null
    try { record = await this.hq.record(t.channel, id) } catch (error) { if (!(error instanceof HqNo)) throw error; problems.push(`The Delivery Engine refused to say how it is (${error.code})`) }
    if (!record && !problems.length) problems.push("The Delivery Engine has no record of this trip")
    for (const now of record?.groups_status ?? []) {
      const g = groups.find((x) => x.id === now.group_id)
      if (!g) { problems.push("The Delivery Engine speaks of goods that aren't on this trip"); continue }
      try { await this.became(t, g, now) } catch (error) { if (!(error instanceof Refused)) throw error; problems.push(error.words) }
    }
    await this.db.as("delivery", async (tx) => {
      const over = !(await tx.query("select 1 from delivery.groups where trip = $1 and ended_at is null", [id])).length, tries = problems.length ? t.tries + 1 : 0
      // Sooner or later a person repairs it. Until then it is asked less and less often.
      await tx.query(`update delivery.trips set trouble = case when $2::text is not null then $2 when tries > 0 then null else trouble end, tries = $3, look_at = now() + make_interval(secs => $4),
        state = case when $5 and state = 'booked' then 'ended' else state end, ended_at = case when $5 then coalesce(ended_at, now()) end where id = $1`, [id, problems[0] ?? null, tries, over ? 6 * 3600 : Math.min(6 * 3600, tries * 600), over])
    })
  }

  /** Brings our side to what the carrier says of one load. Cut off anywhere, it does the rest the next time. */
  private async became(t: TripRow, g: GroupRow, now: HqRecord["groups_status"][number]) {
    const set = (words: string, values: unknown[]) => this.db.as("delivery", (tx) => tx.query(`update delivery.groups set ${words} where trip = $1 and id = $2`, [t.id, g.id, ...values]))
    // It is over: `parts` was told, and nothing that comes later may undo it. A person looks.
    if (g.ended_at) { if ((now.needs_attention || now.status !== g.status) && !g.attention) await set("attention = true", []); return }
    const { status } = now, at = new Date(Math.min(Date.parse(now.at), Date.now())), whom = whomOf(t)
    const left = !["packed", "ready_for_collection", "cancelled"].includes(status), over = (ENDED as readonly string[]).includes(status)
    if (left && !g.parcel && status !== "returned_to_origin") {
      const tracking = now.tracking_url && now.tracking_url.length <= 200 ? now.tracking_url : null
      g.parcel = (await this.parts.send(whom, t.part, null, { lines: g.lines, carrier: now.courier || null, tracking, from: `${t.id}:${g.id}` })).parcel
      await set("parcel = $3", [g.parcel])
    }
    if (status === "delivered" || status === "collected") await this.parts.arrived(whom, g.parcel!, null, at)
    if (status === "returned_to_origin" && g.parcel) await this.parts.cameBack(whom, g.parcel, null, "The carrier brought it back")
    // Called off after the goods had left: nobody knows where they are.
    const lost = status === "cancelled" && g.parcel !== null
    await set("status = $3, at = $4, attention = attention or $5, ended_at = case when $6 then now() end", [status, at, Boolean(now.needs_attention) || lost, over])
  }

  // ---- Inside ----
  private async one(tx: Tx, id: string) { return (await tx.query<TripRow>("select * from delivery.trips where id = $1 for update", [id]))[0] ?? refuse("There is no such trip", 404) }
  private trouble(tx: Tx, id: string, words: string) { return tx.query("update delivery.trips set trouble = $2 where id = $1", [id, words.slice(0, 1000)]).then(() => {}) }
  private async note(tx: Tx, p: { store: StoreId; order: string; number: number | null }, person: By, words: string) { await history.note(tx, (await this.registry.store(p.store, tx))!.key, await named(this.rights, tx, person), "delivery", `${words} order ${p.number ?? p.order}`) }
}
