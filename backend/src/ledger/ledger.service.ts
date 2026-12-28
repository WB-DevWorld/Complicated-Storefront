import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import type { z } from "zod"
import { Database, type Event, Events, refuse, type StoreId, type Tx } from "../platform/index.js"
import { chargeMade, chargeSettled } from "../plans/index.js"
import { Registry } from "../registry/index.js"
import { orderPaid, partClosed, partDelivered, partHeld, partRefunded, said } from "./events.js"
import { type Ask, askShape, divide, type Division, divisionShape, type Rules, rulesShape, type Sold, spread, takenOf, takeOf } from "./shares.js"
import { balancesOf, book, decides, type For, forOf, forReal, type Line, rulesNow, storeBalances } from "./store.js"

type Payment = { order_id: string; reference: string | null; business: string; store: string; currency: string; amount: string; test: boolean; paid_at: Date; said: { division: Division }; fee: string | null }
type Known = Omit<z.output<typeof said.partRefunded>, "at">
type Heard<E> = E extends Event<infer T> ? T : never
const DAY = 86_400_000

/** Who earned and owes what. Everything here is worked out from the entries, which are only ever added. */
@Injectable()
export class Ledger implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Registry) private readonly registry: Registry) {}
  private for<T>(whom: For, work: (tx: Tx) => Promise<T>) { return forOf(this.db)(whom, work) }

  onModuleInit() {
    const on = <K extends keyof typeof said>(name: string, e: Parameters<Events["on"]>[0], shape: K, run: (tx: Tx, x: z.output<(typeof said)[K]>) => Promise<void>) =>
      this.events.on(e, "ledger", name, (tx, x) => run(tx, said[shape].parse(x) as z.output<(typeof said)[K]>))
    on("order-paid", orderPaid, "orderPaid", (tx, x) => this.paid(tx, x))
    on("part-refunded", partRefunded, "partRefunded", (tx, x) => this.refunded(tx, x))
    on("part-delivered", partDelivered, "partDelivered", (tx, x) => this.freed(tx, x, "delivered"))
    on("part-closed", partClosed, "partClosed", (tx, x) => this.freed(tx, x, "closed"))
    on("part-held", partHeld, "partHeld", (tx, x) => this.held(tx, x))
    this.events.on(chargeMade, "ledger", "plan-charge", (tx, x) => this.charged(tx, x))
    this.events.on(chargeSettled, "ledger", "plan-settled", (tx, x) => this.settled(tx, x))
  }

  /**
   * Who gets what of a payment that is about to be made. Only reads, so ask as often as you like. Two baskets that are
   * open at once may both keep back the same debt: the seller then has a balance of that much.
   */
  async divide(ask: Ask): Promise<Division> {
    const read = askShape.safeParse(ask)
    if (!read.success) return refuse("This payment can't be divided: something about it is missing or wrong")
    const a = read.data
    if (!a.test && !forReal()) return refuse("Real payments aren't divided on this server", 409)
    // Whoever is named here sees these rows later, so the names have to be right.
    const of = await this.registry.store(a.store), places = await Promise.all(a.parts.map((p) => this.registry.place(p.place)))
    if (of?.business !== a.business || a.parts.some((p, i) => places[i]?.store !== a.store || places[i]?.business !== p.business)) return refuse("A part names a seller who isn't in this store", 409)
    return this.for("platform", async (tx) => {
      const debts = new Map<string, number>()
      for (const b of await balancesOf(tx, a.test, { places: a.parts.map((p) => p.place) })) if (b.currency === a.currency && b.balance < 0) debts.set(b.place, -b.balance)
      for (const b of await storeBalances(tx, a.test, a.store)) if (b.currency === a.currency && b.balance < 0) debts.set("", -b.balance)
      const answer = divisionShape.safeParse(divide(a, await rulesNow(tx, a.store), debts))
      return answer.success ? answer.data : refuse(`This payment can't be divided: ${answer.error.issues[0]!.message}`)
    })
  }

  /** The rules that count for a store now. */
  async rules(whom: For, store: string): Promise<Rules> {
    const of = await this.registry.store(store as StoreId)
    if (!of || !decides(whom, { host: of.business, store })) return refuse("There is no such store", 404)
    return this.for(whom, (tx) => rulesNow(tx, store))
  }
  /** For baskets divided from now on. Payments made before keep theirs, except where a refund is taken from: that is a fact about Paystack. */
  async setRules(store: string, rules: Rules, by: string, was?: Rules) {
    const of = await this.registry.store(store as StoreId)
    if (!of) return refuse("There is no such store", 404)
    await this.for("platform", async (tx) => {
      await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`ledger rules ${store}`])
      const now = JSON.stringify(await rulesNow(tx, store)), next = JSON.stringify(rulesShape.parse(rules))
      if (was && JSON.stringify(rulesShape.parse(was)) !== now) refuse("Somebody else has changed these rules meanwhile. Look at them again first", 409)
      if (next !== now) await tx.query("insert into ledger.rules (business, store, rules, written_by) values ($1, $2, $3, $4)", [of.business, store, next, by])
    })
  }

  private async paid(tx: Tx, x: z.output<typeof said.orderPaid>) {
    const d = x.division, words = JSON.stringify(x)
    const [fresh] = await tx.query(`insert into ledger.payments (order_id, reference, business, store, currency, amount, test, paid_at, said) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict (order_id) do nothing returning order_id`,
      [x.order, x.reference, d.business, d.store, d.currency, d.amount, d.test, x.paidAt, words])
    if (!fresh) {
      const [had] = await tx.query<{ same: boolean }>("select said = $2::jsonb same from ledger.payments where order_id = $1", [x.order, words])
      if (!had?.same) throw new Error("This order was booked before with other figures")
      return
    }
    const money = x.reference === null ? "cash" : "main"
    // Without Paystack nothing can have been divided off.
    if (x.reference === null && (d.share !== null || d.parts.some((p) => p.share !== null))) throw new Error("A payment outside Paystack can't be divided")
    for (const p of d.parts) {
      const own = p.business === d.business, e = { business: p.business, host: d.business, store: d.store, currency: d.currency, test: d.test, order: x.order, part: p.part, at: x.paidAt }
      await tx.query("insert into ledger.parts (part, order_id, place, business, host, store, free_at, number) values ($1, $2, $3, $4, $5, $6, $7, $8)",
        [p.part, x.order, p.place, p.business, d.business, d.store, d.rules.freeWhen === "paid" ? new Date(Date.parse(x.paidAt) + p.terms.payoutDays * DAY) : null, x.number])
      await book(tx, { ...e, cause: `sale ${p.part}`, kind: "sale" }, [{ account: money, amount: p.gross }, { account: "platform", amount: p.platformFee },
        ...(own ? [{ account: "store", amount: p.gross - p.platformFee } as Line] : [{ account: "place", place: p.place, amount: p.gross - p.commission } as Line, { account: "store", amount: p.commission - p.platformFee } as Line])])
      if (p.share) await book(tx, { ...e, cause: `share ${p.part}`, kind: "share" }, [{ account: "place", place: p.place, amount: -p.share }, { account: "main", amount: -p.share }])
    }
    if (d.share) await book(tx, { business: d.business, host: d.business, store: d.store, currency: d.currency, test: d.test, order: x.order, at: x.paidAt, cause: `share of the store ${x.order}`, kind: "share" }, [{ account: "store", amount: -d.share }, { account: "main", amount: -d.share }])
  }

  private async part(tx: Tx, part: string) {
    const [row] = await tx.query<Payment & { free_at: Date | null }>("select y.*, p.free_at from ledger.parts p join ledger.payments y using (order_id) where p.part = $1 for update of p", [part])
    // It is tried again: the payment may still be on its way.
    if (!row) throw new Error("The payment of this part isn't booked yet")
    return { pay: row, p: row.said.division.parts.find((x) => x.part === part)! }
  }

  /**
   * The seller gives back what the customer gets, less the commission on it. Commission is worked out again for what
   * remains, so that after a whole refund none is left.
   */
  private async refunded(tx: Tx, x: z.output<typeof said.partRefunded>) {
    const { pay, p } = await this.part(tx, x.part), d = pay.said.division, own = p.business === d.business
    const before = (await tx.query<{ note: string }>("select note from ledger.entries where part = $1 and kind = 'refund'", [x.part])).map((r) => JSON.parse(r.note) as Known)
    const again = before.find((b) => b.refund === x.refund)
    if (again) { if ((["amount", "goods", "delivery", "tax"] as const).some((k) => again[k] !== x[k])) throw new Error("This refund was booked before with other figures"); return }
    const sum = (k: "amount" | "goods" | "delivery" | "tax") => before.reduce((a, b) => a + b[k], 0)
    if (sum("amount") + x.amount > p.gross) throw new Error("More would be refunded than the part cost")
    const left = (more: Sold) => ({ goods: p.goods - sum("goods") - more.goods, delivery: p.delivery - sum("delivery") - more.delivery, tax: p.tax - sum("tax") - more.tax })
    const back = (terms: Parameters<typeof takenOf>[0]) => (d.rules.commissionBack ? takenOf(terms, left({ goods: 0, delivery: 0, tax: 0 })) - takenOf(terms, left(x)) : 0)
    const commission = own ? 0 : back(p.terms), fee = back(takeOf(p.fee)), seller = x.amount - commission
    const e = { business: p.business, host: d.business, store: d.store, currency: d.currency, test: d.test, order: pay.order_id, part: x.part, at: x.at }
    const { at: _, ...known } = x
    await book(tx, { ...e, cause: `refund ${x.refund} ${x.part}`, kind: "refund", note: JSON.stringify(known satisfies Known) }, [{ account: pay.reference === null ? "cash" : "main", amount: -x.amount }, { account: "platform", amount: -fee },
      ...(own ? [{ account: "store", amount: fee - x.amount } as Line] : [{ account: "place", place: p.place, amount: -seller } as Line, { account: "store", amount: fee - commission } as Line])])
    // Paystack took it from the accounts it had given the money to, so nobody owes us that part.
    if ((await rulesNow(tx, d.store)).refundFrom === "accounts") {
      const [had] = await tx.query<{ place: string; store: string }>(`select coalesce(sum(l.amount) filter (where l.account = 'place'), 0) place, coalesce(sum(l.amount) filter (where l.account = 'store'), 0) store
        from ledger.lines l join ledger.entries y on y.id = l.entry where y.kind in ('share', 'taken_back') and (y.part = $1 or (l.account = 'store' and y.order_id = $2))`, [x.part, pay.order_id])
      const place = own ? 0 : Math.min(seller, -Number(had!.place)), store = Math.max(0, Math.min((own ? x.amount : commission) - fee, -Number(had!.store)))
      await book(tx, { ...e, cause: `taken back ${x.refund} ${x.part}`, kind: "taken_back" }, [{ account: "main", amount: place + store }, { account: "place", place: p.place, amount: place }, { account: "store", amount: store }])
    }
  }

  /** From here to the end of the caller's change no payout to this seller is proposed, and nobody else pays back their money. */
  async still(tx: Tx, place: string) { await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`ledger.place ${place}`]) }
  /**
   * Whether a seller's balance bears what they want to pay back, apart from what Paystack gave them with the payment.
   * `wanted`: for each of their parts with a refund that isn't done, all that goes back of it, with what went back
   * before. Ask for `still` first. False too when a payment isn't booked yet: nobody knows the balance then.
   */
  bears(tx: Tx, place: string, wanted: ({ part: string } & Sold)[]): Promise<boolean> {
    return this.db.inside(tx, "ledger", async (t) => {
      const needs = new Map<string, number>()
      for (const { part, ...back } of wanted) {
        const [pay] = await t.query<Payment>("select y.* from ledger.parts p join ledger.payments y using (order_id) where p.part = $1", [part])
        if (!pay) return false
        const d = pay.said.division, p = d.parts.find((x) => x.part === part)!, rest = { goods: p.goods - back.goods, delivery: p.delivery - back.delivery, tax: p.tax - back.tax }
        const costs = back.goods + back.delivery + back.tax - (d.rules.commissionBack ? takenOf(p.terms, p) - takenOf(p.terms, rest) : 0)
        const [had] = await t.query<{ booked: string; given: string }>(`select coalesce(-sum(l.amount) filter (where y.kind = 'refund'), 0) booked, coalesce(-sum(l.amount) filter (where y.kind = 'share'), 0) given
          from ledger.lines l join ledger.entries y on y.id = l.entry where y.part = $1 and l.account = 'place'`, [part])
        const key = `${pay.currency} ${pay.test}`
        // What Paystack gave them with the payment they owe after a refund, and it is kept back from later baskets (`recover`).
        needs.set(key, (needs.get(key) ?? 0) + Math.max(0, costs - Math.max(Number(had!.booked), Number(had!.given))))
      }
      for (const [key, need] of needs) {
        const [currency, test] = key.split(" "), has = (await balancesOf(t, test === "true", { places: [place] })).find((b) => b.currency === currency)?.balance ?? 0
        if (need > 0 && need > has) return false
      }
      return true
    })
  }

  private async freed(tx: Tx, x: { part: string; at: string }, what: "delivered" | "closed") {
    const { pay, p } = await this.part(tx, x.part), frees = pay.said.division.rules.freeWhen === what
    await tx.query(`update ledger.parts set ${what}_at = coalesce(${what}_at, $2), free_at = coalesce(free_at, $3) where part = $1`, [x.part, x.at, frees ? new Date(Date.parse(x.at) + p.terms.payoutDays * DAY) : null])
  }
  /** What was said last counts, in whatever order it arrives. */
  private async held(tx: Tx, x: z.output<typeof said.partHeld>) {
    await this.part(tx, x.part)
    await tx.query("update ledger.parts set held = $2, held_why = $3, held_at = $4 where part = $1 and (held_at is null or held_at <= $4)", [x.part, x.held, x.held ? x.why : null, x.at])
  }

  /** A store owes for a month of its plan. Only `plans` ends that: nothing is kept back from sales for it, or it could be asked for twice. */
  private async charged(tx: Tx, x: Heard<typeof chargeMade>) {
    await book(tx, { business: x.business, host: x.business, store: x.store, currency: x.currency, test: x.test, cause: `plan ${x.id}`, kind: "plan_charge", note: `${x.firstDay} ${x.until}` }, [{ account: "platform", amount: x.amount }, { account: "plan", amount: -x.amount }])
  }
  private async settled(tx: Tx, x: Heard<typeof chargeSettled>) {
    // The two are separate jobs, so this one can come first. It is then tried again.
    if (!(await tx.query("select 1 from ledger.entries where cause = $1", [`plan ${x.id}`])).length) throw new Error("This charge isn't booked yet")
    await book(tx, { business: x.business, host: x.business, store: x.store, currency: x.currency, test: x.test, cause: `plan settled ${x.id}`, kind: x.how === "paid" ? "plan_paid" : "plan_waived" },
      [x.how === "paid" ? { account: "cash", amount: x.amount } : { account: "platform", amount: -x.amount }, { account: "plan", amount: x.amount }])
  }

  /** What Paystack kept of a payment for itself. Known only afterwards, from Paystack. Booked once. */
  async fee(tx: Tx, order: string, fee: number) {
    const [pay] = await tx.query<Payment>("select * from ledger.payments where order_id = $1 for update", [order])
    if (!pay || pay.fee !== null) return
    await tx.query("update ledger.payments set fee = $2 where order_id = $1", [order, fee])
    const d = pay.said.division, e = { business: d.business, host: d.business, store: d.store, currency: d.currency, test: d.test, order, at: pay.paid_at }
    if (d.rules.feeBearer === "sellers") {
      for (const [i, part] of spread(fee, d.parts.map((p) => p.gross)).entries()) {
        const p = d.parts[i]!, own = p.business === d.business
        await book(tx, { ...e, business: p.business, part: p.part, cause: `fee ${p.part}`, kind: "fee" }, [own ? { account: "store", amount: -part } : { account: "place", place: p.place, amount: -part }, { account: "main", amount: -part }])
      }
    } else {
      const account = d.rules.feeBearer === "store" ? "store" : "platform"
      // Taken from the store's own share: it bears the fee and was given that much less, and the main account never saw it.
      await book(tx, { ...e, cause: `fee ${order}`, kind: "fee" }, d.bearer ? [{ account, amount: -fee }, { account, amount: fee }] : [{ account, amount: -fee }, { account: "main", amount: -fee }])
    }
  }

  /**
   * A store with one seller sells while this program is away, so its payment is divided by what Medusa was given
   * beforehand. Paystack says afterwards what the store really got, and that is booked. Booked once.
   */
  async given(tx: Tx, order: string, amount: number) {
    const [pay] = await tx.query<Payment>("select * from ledger.payments where order_id = $1", [order])
    if (!pay || !amount) return
    const d = pay.said.division
    await book(tx, { business: d.business, host: d.business, store: d.store, currency: d.currency, test: d.test, order, at: pay.paid_at, cause: `share of the store ${order}`, kind: "share" }, [{ account: "store", amount: -amount }, { account: "main", amount: -amount }])
  }

  /** What belongs to each seller of a store and to the store. A seller who asks sees only their own. */
  async balances(whom: For, store: string, test = !forReal()) {
    const of = await this.registry.store(store as StoreId)
    if (!of) return refuse("There is no such store", 404)
    const theirs = decides(whom, { host: of.business, store })
    return this.for(whom, async (tx) => ({ test, store: theirs ? await storeBalances(tx, test, store) : null, plan: theirs ? (await storeBalances(tx, test, store, "plan")).filter((b) => b.balance) : null, sellers: await balancesOf(tx, test, { store }) }))
  }

  /** A seller's statement, the newest first. `before`: the last id of the page before. */
  statement(whom: For, place: string, o: { before?: string | undefined; test?: boolean } = {}) {
    return this.for(whom, async (tx) => {
      const rows = await tx.query<{ id: string; kind: string; currency: string; amount: string; order_id: string | null; number: number | null; part: string | null; note: string | null; happened_at: Date; booked_at: Date }>(`select l.id, e.kind, l.currency, l.amount, e.order_id, p.number, e.part, e.note, e.happened_at, e.booked_at
        from ledger.lines l join ledger.entries e on e.id = l.entry left join ledger.parts p on p.part = e.part where l.place = $1 and l.account = 'place' and l.test = $2 and ($3::bigint is null or l.id < $3) order by l.id desc limit 101`, [place, o.test ?? !forReal(), o.before ?? null])
      // The note of a refund is only for ourselves.
      return { more: rows.length > 100, lines: rows.slice(0, 100).map((r) => ({ id: r.id, what: r.kind, currency: r.currency, amount: Number(r.amount), order: r.order_id, number: r.number, part: r.part, note: r.kind === "refund" ? null : r.note, at: r.happened_at.toISOString(), booked: r.booked_at.toISOString() })) }
    })
  }
}
