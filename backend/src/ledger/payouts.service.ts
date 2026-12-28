import { Inject, Injectable } from "@nestjs/common"
import { Database, Events, type PlaceId, refuse, type Tx } from "../platform/index.js"
import { Registry, Rights } from "../registry/index.js"
import { payoutPaid } from "./events.js"
import { balancesOf, book, decides, type For, forOf, forReal, rulesNow } from "./store.js"

/** Who does it, by AccessLobby's number for them. Whoever asks has checked that they may. */
export type Who = string
type Row = { id: string; place: string; business: string; host: string; store: string; currency: string; test: boolean; amount: string; state: string; proposed_by: string; proposed_at: Date; approved_by: string | null; approved_at: Date | null; ended_by: string | null; ended_at: Date | null; reference: string | null; why: string | null }
type Fix = { id: string; place: string; business: string; host: string; store: string; currency: string; test: boolean; amount: string; why: string; state: string; proposed_by: string; proposed_at: Date; decided_by: string | null; decided_at: Date | null }
const NONE = "There is no such payout", NO_FIX = "There is no such correction", SECOND = "A second person has to decide this, not the one who proposed it", OWN = "You work for this seller, so somebody else has to decide this", BARRED = "This seller is suspended and gets no payouts for now"
const iso = (d: Date | null) => d?.toISOString() ?? null

/**
 * Money that a person sends to a seller, and corrections. Nothing here sends money: a person pays, and writes down
 * the bank's or Paystack's reference. Each needs two people. Only the store's owner or the platform decides, never the seller.
 */
@Injectable()
export class Payouts {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Registry) private readonly registry: Registry, @Inject(Events) private readonly events: Events, @Inject(Rights) private readonly rights: Rights) {}
  private for<T>(whom: For, work: (tx: Tx) => Promise<T>) { return forOf(this.db)(whom, work) }
  /** Suspended by the store or the platform, or its business is. One that only stopped selling still gets what is owed. */
  private async barred(place: PlaceId, tx: Tx) {
    const p = await this.registry.place(place, tx)
    return !p || p.status === "suspended" || (await this.registry.business(p.business, tx))?.status === "suspended"
  }
  /** The businesses this person works for. Nobody decides about money that goes to one of them, whatever else they may do. Asked before the work begins, because a store doesn't see who works for its sellers. */
  private async worksFor(by: Who) { return new Set<string>((await this.rights.mine(by)).map((h) => h.business)) }
  private real(test: boolean) { if (!test && !forReal()) refuse("Real money isn't paid out on this server", 409) }

  /** Everything that is free now for one seller, set aside at once. Sent twice with the same id, it is one payout. */
  propose(whom: For, by: Who, x: { id: string; place: string; currency: string; test?: boolean | undefined }) {
    const test = x.test ?? !forReal(); this.real(test)
    return this.for(whom, async (tx) => {
      await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`ledger.place ${x.place}`])
      const [had] = await tx.query<Row>("select * from ledger.payouts where id = $1", [x.id])
      if (had) return had.place === x.place && had.currency === x.currency ? this.told(had) : refuse("Another payout has this number", 409)
      const seller = await this.registry.place(x.place as PlaceId, tx)
      if (!seller || !decides(whom, seller)) return refuse("There is no such seller", 404)
      if (await this.barred(seller.id, tx)) refuse(BARRED, 409)
      if ((await tx.query("select 1 from ledger.payouts where place = $1 and currency = $2 and test = $3 and state in ('proposed', 'approved')", [x.place, x.currency, test])).length) refuse("Another payout to this seller isn't finished", 409)
      const free = (await balancesOf(tx, test, { places: [x.place] })).find((b) => b.currency === x.currency)?.free ?? 0
      if (free < (await rulesNow(tx, seller.store)).leastPayout) refuse("There is not enough to pay out yet", 409)
      const [row] = await tx.query<Row>("insert into ledger.payouts (id, place, business, host, store, currency, test, amount, proposed_by) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict (id) do nothing returning *", [x.id, x.place, seller.business, seller.host, seller.store, x.currency, test, free, by])
      // Somebody else has it, whom this one can't see.
      if (!row) return refuse("Another payout has this number", 409)
      await this.move(tx, row, "set_aside", by, [{ account: "place", place: x.place, amount: -free }, { account: "on_its_way", place: x.place, amount: free }])
      return this.told(row)
    })
  }

  async approve(whom: For, by: Who, id: string) {
    const own = await this.worksFor(by)
    return this.change(whom, id, async (tx, p) => {
      if (p.state === "approved" && p.approved_by === by) return
      if (p.state !== "proposed") refuse("This payout was decided already", 409)
      if (p.proposed_by === by) refuse(SECOND, 409)
      if (own.has(p.business)) refuse(OWN, 403)
      if (await this.barred(p.place as PlaceId, tx)) refuse(BARRED, 409)
      // A refund or a dispute since then can have taken what was free.
      const now = (await balancesOf(tx, p.test, { places: [p.place] })).find((b) => b.currency === p.currency)
      if ((now?.free ?? 0) < 0) refuse("Since this was proposed the seller's balance has become smaller. Refuse it and propose it again", 409)
      await tx.query("update ledger.payouts set state = 'approved', approved_by = $2, approved_at = now() where id = $1", [id, by])
    })
  }

  /** The money has gone. `reference`: what the bank or Paystack calls it. */
  async paid(whom: For, by: Who, id: string, reference: string) {
    const own = await this.worksFor(by)
    return this.change(whom, id, async (tx, p) => {
      if (p.state === "paid" && p.reference === reference) return
      if (p.state !== "approved") refuse("Only an approved payout can be paid", 409)
      if (own.has(p.business)) refuse(OWN, 403)
      await tx.query("update ledger.payouts set state = 'paid', ended_by = $2, ended_at = now(), reference = $3 where id = $1", [id, by, reference])
      await this.move(tx, p, "paid_out", by, [{ account: "on_its_way", place: p.place, amount: -Number(p.amount) }, { account: "main", amount: -Number(p.amount) }])
      await this.events.say(tx, payoutPaid, { payout: id, place: p.place as PlaceId, currency: p.currency, amount: Number(p.amount), test: p.test }, p.business)
    })
  }

  /** Nothing was sent: the seller's balance has it again. */
  stop(whom: For, by: Who, id: string, why: string) {
    return this.change(whom, id, async (tx, p) => {
      if (["refused", "failed"].includes(p.state)) return
      if (p.state === "paid") refuse("This payout has been paid. Write a correction instead", 409)
      await tx.query("update ledger.payouts set state = $2, ended_by = $3, ended_at = now(), why = $4 where id = $1", [id, p.state === "approved" ? "failed" : "refused", by, why])
      await this.move(tx, p, "given_back", by, [{ account: "on_its_way", place: p.place, amount: -Number(p.amount) }, { account: "place", place: p.place, amount: Number(p.amount) }])
    })
  }

  list(whom: For, o: { store?: string | undefined; place?: string | undefined }) {
    return this.for(whom, async (tx) => ({ payouts: (await tx.query<Row>("select * from ledger.payouts where ($1::text is null or store = $1) and ($2::text is null or place = $2) order by proposed_at desc, id limit 200", [o.store ?? null, o.place ?? null])).map((r) => this.told(r, whom)) }))
  }

  /** Asks for a correction between a seller and the store: above nothing the seller gains. It books nothing yet. */
  correct(whom: For, by: Who, x: { id: string; place: string; currency: string; amount: number; why: string; test?: boolean | undefined }) {
    const test = x.test ?? !forReal()
    return this.for(whom, async (tx) => {
      const seller = await this.registry.place(x.place as PlaceId, tx)
      if (!seller || !decides(whom, seller)) return refuse("There is no such seller", 404)
      if (seller.business === seller.host) refuse("The store's own goods have no balance of their own", 409)
      await tx.query("insert into ledger.corrections (id, place, business, host, store, currency, test, amount, why, proposed_by) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) on conflict (id) do nothing", [x.id, x.place, seller.business, seller.host, seller.store, x.currency, test, x.amount, x.why, by])
      const [row] = await tx.query<Fix>("select * from ledger.corrections where id = $1", [x.id])
      if (!row || row.place !== x.place || Number(row.amount) !== x.amount || row.currency !== x.currency || row.why !== x.why) return refuse("Another correction has this number", 409)
      return this.fix(row)
    })
  }
  async decide(whom: For, by: Who, id: string, yes: boolean) {
    const own = await this.worksFor(by)
    return this.for(whom, async (tx) => {
      const [c] = await tx.query<Fix>("select * from ledger.corrections where id = $1 for update", [id])
      if (!c || !decides(whom, c)) return refuse(NO_FIX, 404)
      if (c.state !== "proposed") return c.state === (yes ? "approved" : "refused") ? this.fix(c) : refuse("This correction was decided already", 409)
      if (yes && c.proposed_by === by) refuse(SECOND, 409)
      // Whoever asked for it can still take it back.
      if (c.proposed_by !== by && own.has(c.business)) refuse(OWN, 403)
      const [row] = await tx.query<Fix>("update ledger.corrections set state = $2, decided_by = $3, decided_at = now() where id = $1 returning *", [id, yes ? "approved" : "refused", by])
      if (yes) await book(tx, { ...c, cause: `correction ${id}`, kind: "correction", note: c.why }, [{ account: "place", place: c.place, amount: Number(c.amount) }, { account: "store", amount: -Number(c.amount) }])
      return this.fix(row!)
    })
  }
  corrections(whom: For, store: string) {
    return this.for(whom, async (tx) => ({ corrections: (await tx.query<Fix>("select * from ledger.corrections where store = $1 order by proposed_at desc, id limit 200", [store])).map((c) => this.fix(c, whom)) }))
  }

  private change(whom: For, id: string, work: (tx: Tx, p: Row) => Promise<void>) {
    return this.for(whom, async (tx) => {
      const [p] = await tx.query<Row>("select * from ledger.payouts where id = $1 for update", [id])
      if (!p || !decides(whom, p)) return refuse(NONE, 404)
      this.real(p.test)
      await work(tx, p)
      return this.told((await tx.query<Row>("select * from ledger.payouts where id = $1", [id]))[0]!)
    })
  }
  private async move(tx: Tx, p: Row, kind: "set_aside" | "paid_out" | "given_back", by: Who, lines: Parameters<typeof book>[2]) {
    await book(tx, { business: p.business, host: p.host, store: p.store, currency: p.currency, test: p.test, cause: `${kind} ${p.id}`, kind, note: null }, lines)
  }
  /** A seller sees that it was decided, and not by whom. */
  private told(p: Row, whom?: For) {
    const people = !whom || decides(whom, p)
    return { id: p.id, place: p.place, currency: p.currency, test: p.test, amount: Number(p.amount), state: p.state, proposedAt: iso(p.proposed_at), approvedAt: iso(p.approved_at), endedAt: iso(p.ended_at), reference: p.reference, why: p.why, ...(people ? { proposedBy: p.proposed_by, approvedBy: p.approved_by, endedBy: p.ended_by } : {}) }
  }
  private fix(c: Fix, whom?: For) {
    const people = !whom || decides(whom, c)
    return { id: c.id, place: c.place, currency: c.currency, test: c.test, amount: Number(c.amount), why: c.why, state: c.state, proposedAt: iso(c.proposed_at), decidedAt: iso(c.decided_at), ...(people ? { proposedBy: c.proposed_by, decidedBy: c.decided_by } : {}) }
  }
}
