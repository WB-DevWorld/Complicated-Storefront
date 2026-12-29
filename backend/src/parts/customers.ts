import { Inject, Injectable } from "@nestjs/common"
import { Database, type PlaceId, refuse, type StoreId, type Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import { type Condition, Parts, type Reason } from "./parts.service.js"
import { canComeBack, linesOf, type ParcelRow, type PartRow, type Pieces, type ReturnRow } from "./rows.js"

const iso = (d: Date | null) => d?.toISOString() ?? null, NONE = "There is no such order here."
/** One seller's part of an order, as its customer sees it. No commission, no name of staff, and nothing about the customer. */
export type Seen = { id: string; /** The seller's name in this store. */ seller: string; place: PlaceId; /** The store's own goods. */ own: boolean; state: PartRow["state"]; deliveryBy: string | null
  /** `back`: so many pieces can still be sent back. */ lines: { line: string; pieces: number; back: number }[]
  parcels: { lines: Pieces[]; carrier: string | null; tracking: string | null; state: "sent" | "delivered"; at: string }[]
  returns: { id: string; lines: Pieces[]; reason: string; state: ReturnRow["state"]; answer: string | null; at: string }[]
  /** Whole minor units that went back already. */ refunded: number
  /** Whether goods can be sent back now, and until when once all of it arrived. */ returnable: boolean; returnUntil: string | null }

/**
 * What a customer sees of an order and may ask for. The shop's server has checked who they are (their private link, or their
 * account); here an order is only found in the store that asks.
 */
@Injectable()
export class Customers {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Registry) private readonly registry: Registry, @Inject(Parts) private readonly parts: Parts) {}

  /** Empty while the order was not read yet, or when nobody could divide it. Then the shop shows what Medusa says. */
  async look({ shop, order }: { shop: string; order: string }): Promise<{ parts: Seen[] }> {
    const store = await this.registry.storeByKey(shop)
    if (!store) return { parts: [] }
    return this.db.looking({ business: store.business, store: store.id }, "parts", async (tx) => {
      const parts: Seen[] = []
      for (const p of await this.of(tx, store.id, order)) parts.push(await this.seen(tx, p))
      return { parts }
    })
  }

  async askReturn({ shop, order, part, note, ...x }: { shop: string; order: string; part: string; lines: Pieces[]; reason: Reason; condition?: Condition; note?: string; key: string }) {
    const store = await this.registry.storeByKey(shop) ?? refuse(NONE, 404), whom = { business: store.business, store: store.id }
    if (!(await this.db.within(whom, "parts", (tx) => this.of(tx, store.id, order))).some((p) => p.id === part)) refuse(NONE, 404)
    return this.parts.askReturn(whom, part, "Customer", { ...x, ...(note ? { note } : {}) })
  }

  private of(tx: Tx, store: StoreId, order: string) { return tx.query<PartRow>("select * from parts.parts where store = $1 and order_id = $2 order by id", [store, order]) }

  private async seen(tx: Tx, p: PartRow): Promise<Seen> {
    const place = await this.registry.place(p.place, tx), lines = await linesOf(tx, p.id), back = await canComeBack(tx, p.id, lines)
    const parcels = await tx.query<ParcelRow>("select * from parts.parcels where part = $1 and cancelled_at is null and back_at is null and (sent_at is not null or delivered_at is not null) order by sent_at, id", [p.id])
    const returns = await tx.query<ReturnRow>("select * from parts.returns where part = $1 order by asked_at, id", [p.id]), [paid] = await tx.query<{ back: string }>("select coalesce(sum(goods + delivery), 0) back from parts.refunds where part = $1 and state = 'done'", [p.id])
    const until = p.delivered_at && new Date(p.delivered_at.getTime() + p.return_days * 86_400_000)
    return { id: p.id, seller: place!.name, place: p.place, own: place!.own, state: p.state, deliveryBy: p.delivery_name, lines: lines.map((l) => ({ line: l.id, pieces: l.pieces, back: back.get(l.id)! })),
      parcels: parcels.map((x) => ({ lines: x.lines, carrier: x.carrier, tracking: x.tracking, state: x.arrived_at || x.delivered_at ? "delivered" : "sent", at: iso(x.sent_at ?? x.delivered_at)! })),
      returns: returns.map((r) => ({ id: r.id, lines: r.lines, reason: r.reason, state: r.state, answer: r.answer, at: iso(r.asked_at)! })), refunded: Number(paid!.back),
      returnable: ["sent", "delivered"].includes(p.state) && (!until || until > new Date()) && [...back.values()].some((n) => n > 0), returnUntil: iso(until) }
  }
}
