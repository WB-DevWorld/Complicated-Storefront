import { APIError, type Endpoint } from "payload"
import { refuse } from "./access"
import { Away, askBackend, told } from "./backend"
import { atOf, businessesOn, type Now, personNow } from "./businesses"
import { minorOf } from "./money"
import { PRIVATE } from "./orders"
import { NotReached, partOf } from "./part"
import { sent } from "./together"

/**
 * Each seller's part of an order (docs/architecture/ORDER-PARTS.md), for those who sell and for a store's people. The
 * back end keeps the parts, asks Medusa for the customer's address each time, and decides who may see and do what. This
 * server only says who asks, and neither keeps nor logs anything about a customer. Off until BACKEND_PARTS names both
 * `registry` and `parts`. Not to be mixed up with orders.ts, the brand's own staff looking into Medusa.
 */
export const soldOn = () => businessesOn() && (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("parts")
const AWAY = "The orders can't be reached right now. Try again in a few minutes, and look first whether your last change is there."
/** Who did what comes into the store's history. */
export const { follow: followSold } = partOf("parts", { own: [], away: AWAY })

export const VIEWS = ["ready", "returns", "sent", "delivered", "waiting", "closed", "cancelled", "all"] as const
export type View = (typeof VIEWS)[number]
export type State = "waiting" | "ready" | "sent" | "delivered" | "closed" | "cancelled"
export type Pieces = { line: string; pieces: number }
/** Amounts are whole minor units, tax inside. */
export type Short = { id: string; order: string; number: number | null; place: string; currency: string; placedAt: string; state: State; goods: number; delivery: number; refunded: number; pieces: number; test: boolean }
export type Parcel = { id: string; lines: Pieces[]; carrier: string | null; tracking: string | null; state: "asked" | "sent" | "delivered" | "back" | "cancelled"; /** Said here, and perhaps not in Medusa yet. */ arrived: boolean; problem: string | null; at: string }
/** `note`: the customer's own words. */
export type Return = { id: string; lines: Pieces[]; reason: string; condition: string | null; note: string | null; state: "asked" | "agreed" | "refused" | "received" | "settled" | "withdrawn"; answer: string | null; at: string }
export type Refund = { id: string; goods: number; delivery: number; lines: Pieces[]; why: string; state: "asked" | "done" | "refused"; problem: string | null; at: string }
export type Full = Short & { paidAt: string | null; sentAt: string | null; deliveredAt: string | null; closedAt: string | null; cancelledAt: string | null; deliveryBy: string | null; held: string[]
  lines: { id: string; title: string; variant: string | null; pieces: number; total: number; /** To be sent still. */ left: number }[]; parcels: Parcel[]; returns: Return[]; refunds: Refund[]
  /** Only while goods may be on their way. */ receiver: { name: string; company: string | null; phone: string | null; address: string[]; town: string | null; region: string | null; country: string | null } | null }
export type Loose = { id: string; order: string; number: number | null; currency: string; amount: number }
export type Troubles = { returnDays: number; orders: { id: string; number: number | null; trouble: string }[]; refunds: Loose[] }

async function ask<T>(what: string, body: object, { who }: Now): Promise<T> {
  try { return await askBackend<T>(`parts/${what}`, body, undefined, who) } catch (error) {
    if (!(error instanceof Away)) throw error
    if (error.words) throw new APIError(error.words, error.status, undefined, true)
    console.error(JSON.stringify({ event: "parts_away", reason: told(error) }))
    throw new NotReached(AWAY)
  }
}
export const listOf = (person: Now, at: object, view: View, page = 1, find = "") => ask<{ parts: Short[]; count: number; pages: number }>("list", { at, view, page, ...(find ? { find } : {}) }, person)
export const oneOf = (person: Now, at: object, part: string) => ask<Full>("one", { at, part }, person)
export const troublesIn = (person: Now, at: object) => ask<Troubles>("troubles", { at }, person)

const text = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : null)
/** How many of each line. A field that was left at nothing isn't one of them. */
const piecesOf = (x: unknown) => { const lines = Object.entries(x && typeof x === "object" ? x : {}).map(([line, n]) => ({ line, pieces: Number(n) })).filter((l) => l.pieces !== 0); return lines.length ? lines : refuse("Say how many pieces", 400) }

/** All that the pages about orders can press. `key` is made with each form, so that the same press asked twice is one parcel and one refund. */
export const soldEndpoint: Endpoint = { path: "/sold/:what", method: "post", handler: async (req) => {
  const x = await sent(req), what = req.routeParams?.what, { state, person } = await personNow(req.headers)
  if (!soldOn()) refuse("There is nothing here.", 404)
  if (state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  if (!person) return refuse("Sign in first", 401)
  const found = atOf(x.at), at = found && !("business" in found) ? found : refuse("There is no such page, or it isn't yours", 404), { part, key } = x
  const go = async (to: string, body: object) => { await ask(to, { at, ...body }, person); return Response.json({ done: true }, { headers: PRIVATE }) }
  if (what === "send") return go("send", { part, key, lines: piecesOf(x.pieces), carrier: text(x.carrier), tracking: text(x.tracking) })
  if (what === "arrived") return go("arrived", { parcel: x.parcel })
  if (what === "came-back") return go("came-back", { parcel: x.parcel, why: x.why })
  if (what === "return") return go("returns/ask", { part, key, lines: piecesOf(x.pieces), reason: x.reason })
  if (what === "decide") return go("returns/decide", { return: x.return, to: x.to, answer: text(x.why) })
  if (what === "received") return go("returns/received", { return: x.return, delivery: x.delivery === true })
  if (what === "refund") return go("refund", { part, key, goods: text(x.goods) ? minorOf(x.goods, x.currency) : 0, delivery: text(x.delivery) ? minorOf(x.delivery, x.currency) : 0 })
  if (what === "cancel") return go("cancel", { part, key, lines: piecesOf(x.pieces) })
  if (what === "claim") return go("claim", { part, refund: x.refund })
  if (what === "days") return go("return-days", { days: text(x.days) ? Number(x.days) : -1 })
  return refuse("Nothing we can do came with this", 404)
} }
