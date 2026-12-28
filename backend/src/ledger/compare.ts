import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, refuse, Rounds, type Tx } from "../platform/index.js"
import { Ledger } from "./ledger.service.js"
import { type Paystack, type PaystackPayment, paystackNow } from "./paystack.js"
import type { Division } from "./shares.js"
import { forOf } from "./store.js"

const DAY = 86_400_000
/** Each night looks at so many days again: a refund, or a payment that was begun before midnight, comes later. */
const DAYS = 7
/** A payment that Paystack has and we don't may still be on its way to us. */
const PATIENCE = 60 * 60_000
/** Every reference of a divided payment begins like this. */
const OURS = "core-"

type Pay = { order_id: string; reference: string; business: string; store: string; currency: string; amount: string; fee: string | null; paystack_id: string | null; said: { division: Division }; refunded: string }
type Kind = "missing_here" | "missing_there" | "amount" | "share" | "fee" | "refund"
type Found = { kind: Kind; reference: string; account?: string; business?: string; store?: string; currency?: string; ours: number | null; theirs: number | null }

/**
 * Compares what we booked with what Paystack says, each night. It changes no figure to make them agree. It only adds
 * what nobody else can know: Paystack's fee, and what a store with one seller was really given.
 */
@Injectable()
export class Compare implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Rounds) private readonly rounds: Rounds, @Inject(Ledger) private readonly ledger: Ledger) {}
  private for<T>(work: (tx: Tx) => Promise<T>) { return forOf(this.db)("platform", work) }

  onModuleInit() {
    // Looks every ten minutes whether tonight's is done, from two o'clock on. So one that failed is tried again the same night.
    this.rounds.every("ledger.compare", () => (process.env.LEDGER_COMPARE === "yes" && paystackNow() ? 600 : 0), async () => { const p = paystackNow(); if (p && new Date().getUTCHours() >= 2) await this.tonight(p) })
  }

  async tonight(paystack: Paystack, now = new Date()) {
    const day = now.toISOString().slice(0, 10)
    const [done] = await this.for((tx) => tx.query("select 1 from ledger.looks where day = $1 and test = $2 and ended_at is not null", [day, paystack.test]))
    if (done) return
    await this.for((tx) => tx.query("insert into ledger.looks (day, test, began_at) values ($1, $2, now()) on conflict (day, test) do update set began_at = now()", [day, paystack.test]))
    const r = await this.look(paystack, new Date(now.getTime() - DAYS * DAY), now)
    await this.for((tx) => tx.query("update ledger.looks set ended_at = now(), compared = $3, differ = $4, others = $5 where day = $1 and test = $2", [day, paystack.test, r.compared, r.differ, r.others]))
    console[r.differ ? "error" : "log"](JSON.stringify({ event: "ledger_compared", day, test: paystack.test, ...r }))
  }

  /** No transaction is open while Paystack thinks. */
  private async look(paystack: Paystack, from: Date, to: Date) {
    const found: Found[] = [], seen = new Set<string>(), sources = new Set((process.env.LEDGER_SOURCES ?? "").split(/[\s,]+/).filter(Boolean))
    let others = 0
    const both = async (theirs: PaystackPayment[]) => {
      const ours = new Map((await this.ours(paystack.test, "y.reference = any($2)", [theirs.map((t) => t.reference)])).map((p) => [p.reference, p]))
      for (const t of theirs) {
        const p = ours.get(t.reference)
        if (p) { seen.add(t.reference); found.push(...(await this.payment(p, t))) }
        else if (t.reference.startsWith(OURS) || (t.source !== null && sources.has(t.source))) { seen.add(t.reference); found.push({ kind: "missing_here", reference: t.reference, currency: t.currency, ours: null, theirs: t.amount }) }
        else others++
      }
    }
    let some: PaystackPayment[] = []
    for await (const t of paystack.payments(from, new Date(to.getTime() - PATIENCE))) if (some.push(t) === 100) { await both(some); some = [] }
    await both(some)

    // Ours that weren't in the list are asked for one by one, and so is whatever differed before.
    const open = await this.for((tx) => tx.query<{ reference: string }>("select distinct reference from ledger.differences where gone_at is null and test = $1", [paystack.test]))
    const mine = await this.ours(paystack.test, "(y.paid_at >= $2 or y.reference = any($3))", [from, open.map((o) => o.reference)])
    for (const p of mine) {
      if (seen.has(p.reference)) continue
      seen.add(p.reference)
      const t = await paystack.payment(p.reference)
      // A payment that was paid back as a whole is "reversed" there.
      found.push(...(t && ["success", "reversed"].includes(t.status) ? await this.payment(p, t) : [this.about(p, "missing_there", Number(p.amount), null)]))
    }
    for (const { reference } of open) if (!seen.has(reference)) {
      seen.add(reference)
      const t = await paystack.payment(reference)
      if (t && t.status === "success") found.push({ kind: "missing_here", reference, currency: t.currency, ours: null, theirs: t.amount })
    }

    // Refunds: every payment that one of us two says something was paid back of.
    const numbers = new Set<number>()
    for await (const r of paystack.refunds({ from, to })) numbers.add(r.transaction)
    const paidBack = await this.ours(paystack.test, `y.paystack_id is not null and (y.paystack_id = any($2::bigint[]) or y.reference = any($4) or exists (select from ledger.entries e where e.order_id = y.order_id and e.kind = 'refund' and e.happened_at >= $3))`, [[...numbers], from, open.map((o) => o.reference)])
    for (const p of paidBack) {
      seen.add(p.reference)
      let done = 0, asked = 0
      for await (const r of paystack.refunds({ payment: Number(p.paystack_id) })) if (r.status !== "failed") { asked += r.amount; if (r.status === "processed") done += r.amount }
      const ours = Number(p.refunded)
      // Between its beginning and its end a refund counts for either.
      if (ours < done || ours > asked) found.push(this.about(p, "refund", ours, done))
    }
    await this.write(paystack.test, found, [...seen])
    return { compared: mine.length, differ: new Set(found.map((f) => f.reference)).size, others }
  }

  private ours(test: boolean, which: string, values: unknown[]) {
    return this.for((tx) => tx.query<Pay>(`select y.order_id, y.reference, y.business, y.store, y.currency, y.amount, y.fee, y.paystack_id, y.said,
      coalesce((select -sum(l.amount) from ledger.entries e join ledger.lines l on l.entry = e.id where e.order_id = y.order_id and e.kind = 'refund' and l.account = 'main'), 0) refunded
      from ledger.payments y where y.reference is not null and y.test = $1 and ${which}`, [test, ...values]))
  }
  private about = (p: Pay, kind: Kind, ours: number | null, theirs: number | null, account?: string): Found => ({ kind, reference: p.reference, business: p.business, store: p.store, currency: p.currency, ours, theirs, ...(account ? { account } : {}) })

  private async payment(p: Pay, t: PaystackPayment): Promise<Found[]> {
    if (t.amount !== Number(p.amount) || t.currency !== p.currency) return [this.about(p, "amount", Number(p.amount), t.amount)]
    const d = p.said.division, found: Found[] = [], single = d.account === null && d.parts.every((x) => x.business === d.business)
    // Only the first figure is booked. Another one later is a difference for a person.
    await this.for(async (tx) => {
      await tx.query("update ledger.payments set paystack_id = $2 where order_id = $1 and paystack_id is null", [p.order_id, t.id])
      if (t.fee !== null) await this.ledger.fee(tx, p.order_id, t.fee)
      if (single && t.shares) await this.ledger.given(tx, p.order_id, [...t.shares.values()].reduce((a, b) => a + b, 0))
    })
    if (p.fee !== null && t.fee !== null && Number(p.fee) !== t.fee) found.push(this.about(p, "fee", Number(p.fee), t.fee))
    if (single) {
      // What Medusa was given beforehand, against what the store's plan says: the main account keeps the platform's fee.
      const kept = d.parts.reduce((a, x) => a + x.platformFee, 0)
      if (t.shares && t.main !== null && t.main !== kept) found.push(this.about(p, "share", kept, t.main))
      return found
    }
    const expected = new Map<string, number>(), add = (code: string | null, amount: number | null) => { if (code && amount) expected.set(code, (expected.get(code) ?? 0) + amount) }
    for (const x of d.parts) add(x.account, x.share)
    // Paystack says what an account got after its own fee.
    add(d.account, d.share === null ? null : d.share - (d.bearer ? (t.fee ?? 0) : 0))
    const given = t.shares ?? new Map<string, number>()
    for (const code of new Set([...expected.keys(), ...given.keys()])) if ((expected.get(code) ?? 0) !== (given.get(code) ?? 0)) found.push(this.about(p, "share", expected.get(code) ?? 0, given.get(code) ?? 0, code))
    return found
  }

  /** Whatever was looked at and is no longer found has gone. The rest stays as it was. */
  private write(test: boolean, found: Found[], seen: string[]) {
    return this.for(async (tx) => {
      const rows = JSON.stringify(found.map((f) => ({ account: "", ...f })))
      await tx.query(`insert into ledger.differences as d (kind, reference, test, account, business, store, currency, ours, theirs) select x.kind, x.reference, $2, x.account, x.business, x.store, x.currency, x.ours, x.theirs
        from jsonb_to_recordset($1::jsonb) x (kind text, reference text, account text, business text, store text, currency text, ours bigint, theirs bigint)
        on conflict (kind, reference, account, test) do update set ours = excluded.ours, theirs = excluded.theirs, last_seen = now(), gone_at = null,
          explained_by = case when (d.ours, d.theirs) is distinct from (excluded.ours, excluded.theirs) then null else d.explained_by end, explanation = case when (d.ours, d.theirs) is distinct from (excluded.ours, excluded.theirs) then null else d.explanation end`, [rows, test])
      await tx.query(`update ledger.differences d set gone_at = now() where test = $2 and gone_at is null and reference = any($3) and not exists (
        select from jsonb_to_recordset($1::jsonb) x (kind text, reference text, account text) where (x.kind, x.reference, x.account) = (d.kind, d.reference, d.account))`, [rows, test, seen])
    })
  }

  /** For the platform's staff: the last comparisons, and what differs now. */
  state() {
    return this.for(async (tx) => ({
      looks: (await tx.query<{ day: string; test: boolean; ended_at: Date | null; compared: number | null; differ: number | null; others: number | null }>("select day::text, test, ended_at, compared, differ, others from ledger.looks order by day desc, test limit 60")).map(({ ended_at, ...l }) => ({ ...l, endedAt: ended_at?.toISOString() ?? null })),
      differences: (await tx.query<{ id: string; kind: Kind; reference: string; test: boolean; account: string; store: string | null; currency: string | null; ours: string | null; theirs: string | null; first_seen: Date; explained_by: string | null; explanation: string | null }>("select * from ledger.differences where gone_at is null order by explained_by is not null, first_seen, id limit 500"))
        .map((d) => ({ id: d.id, kind: d.kind, reference: d.reference, test: d.test, account: d.account || null, store: d.store, currency: d.currency, ours: d.ours === null ? null : Number(d.ours), theirs: d.theirs === null ? null : Number(d.theirs), since: d.first_seen.toISOString(), explainedBy: d.explained_by, explanation: d.explanation })),
    }))
  }
  /** A person knows why. It stays on the list until both agree. */
  explain(by: string, id: string, words: string) {
    return this.for(async (tx) => { if (!(await tx.query("update ledger.differences set explained_by = $2, explanation = $3 where id = $1 and gone_at is null returning id", [id, by, words])).length) refuse("There is no such difference any more", 404); return { done: true } })
  }
}
