import { Inject, Injectable } from "@nestjs/common"
import { asSeen, Database, type Held, type Keeper, type Somebody, type Tx } from "../platform/index.js"
import { linesOf, lockOrder, type ParcelRow, type PartRow, type ReturnRow } from "./rows.js"

const OVER = ["closed", "cancelled"], iso = (d: Date | null) => d?.toISOString() ?? null
/** So much the customer sees themselves (customers.ts). A part also holds the seller's commission and terms, which are none of theirs. */
type Freely = Record<string, unknown>

/**
 * Words about a customer that people typed at an order: what they said about a return, what the seller answered, why a
 * parcel came back, and its tracking number, which leads to an address. The goods and amounts name nobody and stay for the books.
 */
@Injectable()
export class PartsPrivacy implements Keeper {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** The parts of these orders, for another area that keeps something about one. */
  async of(of: Somebody): Promise<string[]> { return this.db.as("parts", async (tx) => (await this.parts(tx, of)).map((p) => p.id)) }
  find(of: Somebody) { return this.db.as("parts", async (tx) => (await this.all(tx, of)).map((x) => x.held)) }
  erase(of: Somebody, print: string) {
    return this.db.as("parts", async (tx) => {
      const all = await this.all(tx, of), answer = asSeen(all.map((x) => x.held), print)
      for (const { held, returns, parcels } of all) if (!held.stays) {
        await tx.query("update parts.returns set note = null, answer = null where id = any($1)", [returns])
        await tx.query("update parts.parcels set tracking = null, carrier = null, back_why = null, problem = null where id = any($1)", [parcels])
      }
      return answer
    })
  }
  private parts(tx: Tx, of: Somebody) { return tx.query<PartRow>("select * from parts.parts where order_id = any($1) and ($2::text is null or store = $2) order by id", [of.orders, of.shop?.store ?? null]) }
  private async all(tx: Tx, of: Somebody): Promise<{ held: Held; returns: string[]; parcels: string[] }[]> {
    for (const order of of.orders.toSorted()) await lockOrder(tx, order)
    const all: { held: Held; returns: string[]; parcels: string[] }[] = []
    for (const p of await this.parts(tx, of)) {
      const returns = await tx.query<ReturnRow>("select * from parts.returns where part = $1 order by id", [p.id]), parcels = await tx.query<ParcelRow>("select * from parts.parcels where part = $1 order by id", [p.id])
      const quarrel = (await tx.query("select 1 from parts.holds where part = $1 and why = 'dispute'", [p.id])).length > 0
      const words: { name: string; facts: Freely; over: boolean; returns: string[]; parcels: string[] }[] = [
        ...returns.filter((r) => r.note ?? r.answer).map((r) => ({ name: "Words about a return", facts: { order: p.number, reason: r.reason, note: r.note, answer: r.answer, asked: iso(r.asked_at) }, over: r.ended_at !== null, returns: [r.id], parcels: [] })),
        ...parcels.filter((x) => x.tracking ?? x.carrier ?? x.back_why ?? x.problem).map((x) => ({ name: "A parcel's way", facts: { order: p.number, carrier: x.carrier, tracking: x.tracking, cameBack: x.back_why, sent: iso(x.sent_at) }, over: OVER.includes(p.state), returns: [], parcels: [x.id] }))]
      for (const w of words) all.push({ returns: w.returns, parcels: w.parcels, held: { what: w.name, shop: null, facts: w.facts, stays: quarrel ? { why: "There is an open dispute about this order. It goes once that is over.", again: true } : w.over ? null : { why: "The order isn't finished. It goes once the order is closed and nothing of it comes back any more.", again: true } } })
      all.push({ returns: [], parcels: [], held: { what: "What was bought", shop: null, stays: { why: "Goods and amounts stay for the books. They name nobody here.", again: false }, facts: { order: p.number, placed: iso(p.placed_at), state: p.state, currency: p.currency, delivery: p.delivery_name, goods: (await linesOf(tx, p.id)).map((l) => ({ title: l.title, pieces: l.pieces })) } } })
    }
    return all
  }
}
