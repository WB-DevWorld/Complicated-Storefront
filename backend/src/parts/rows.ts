import type { Division } from "../ledger/index.js"
import type { Tx } from "../platform/index.js"
import type { Of } from "./whose.js"

/** Rows as Postgres gives them: large numbers come as text. */
export type Pieces = { line: string; pieces: number }
export type State = "waiting" | "ready" | "sent" | "delivered" | "closed" | "cancelled"
export type OrderRow = Pick<Of, "business" | "store"> & { id: string; number: number | null; currency: string; total: string; test: boolean; division: Division | null; placed_at: Date; paid_at: Date | null; cancelled_at: Date | null; trouble: string | null }
export type PartRow = Of & { id: string; order_id: string; number: number | null; currency: string; placed_at: Date; goods: string; goods_tax: string; delivery: string; delivery_tax: string; delivery_option: string | null; delivery_name: string | null
  test: boolean; division: Division["parts"][number] | null; state: State; paid_at: Date | null; sent_at: Date | null; delivered_at: Date | null; closed_at: Date | null; cancelled_at: Date | null; return_days: number }
export type LineRow = Of & { id: string; part: string; product: string | null; variant: string | null; title: string; pieces: number; total: string; tax: string }
export type ParcelRow = Of & { id: string; part: string; lines: Pieces[]; carrier: string | null; tracking: string | null; medusa: string | null; asked_at: Date; sent_at: Date | null; delivered_at: Date | null; cancelled_at: Date | null; arrived_at: Date | null; back_at: Date | null; back_why: string | null; problem: string | null }
export type ReturnRow = Of & { id: string; part: string; lines: Pieces[]; reason: string; condition: string | null; note: string | null; state: "asked" | "agreed" | "refused" | "received" | "settled" | "withdrawn"; answer: string | null; asked_at: Date; decided_at: Date | null; received_at: Date | null; ended_at: Date | null }
export type RefundRow = Of & { id: string; part: string; goods: string; delivery: string; tax: string | null; lines: (Pieces & { amount: number })[]; why: "return" | "not-sent" | "goodwill" | "dispute" | "medusa"; return_id: string | null; state: "asked" | "done" | "refused"; problem: string | null; asked_at: Date; done_at: Date | null }

/** Two that work on the same order wait for each other, until the transaction ends. */
export const lockOrder = (tx: Tx, order: string) => tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`parts.order ${order}`])
export const linesOf = (tx: Tx, part: string) => tx.query<LineRow>("select * from parts.lines where part = $1 order by id", [part])

/** What went back of a part, or is on its way back, tax inside. One that Medusa refused doesn't count. */
export async function backOf(tx: Tx, part: string, only?: "done") {
  const [r] = await tx.query<{ goods: string; delivery: string }>("select coalesce(sum(goods), 0) goods, coalesce(sum(delivery), 0) delivery from parts.refunds where part = $1 and state = any($2)", [part, only ? [only] : ["asked", "done"]])
  return { goods: Number(r!.goods), delivery: Number(r!.delivery) }
}
/** So many pieces of each line. */
export function count(all: Pieces[]) { const n = new Map<string, number>(); for (const x of all) n.set(x.line, (n.get(x.line) ?? 0) + x.pieces); return n }
/** Parcels that are on their way or arrived. */
export const parcelsOut = (tx: Tx, part: string) => tx.query<ParcelRow>("select * from parts.parcels where part = $1 and cancelled_at is null and back_at is null", [part])
/** Pieces that are paid back instead of sent. */
export const neverSent = async (tx: Tx, part: string) => count((await tx.query<{ lines: Pieces[] }>("select lines from parts.refunds where part = $1 and why = 'not-sent' and state <> 'refused'", [part])).flatMap((r) => r.lines))
/** So many pieces of each line can still come back: those that were or will be sent, less what is on its way back. */
export async function canComeBack(tx: Tx, part: string, lines: LineRow[]) {
  const never = await neverSent(tx, part), back = count((await tx.query<{ lines: Pieces[] }>("select lines from parts.returns where part = $1 and state not in ('refused', 'withdrawn')", [part])).flatMap((r) => r.lines))
  return new Map(lines.map((l) => [l.id, Math.max(0, l.pieces - (never.get(l.id) ?? 0) - (back.get(l.id) ?? 0))]))
}
