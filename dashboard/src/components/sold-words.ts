import type { Parcel, Refund, Return, Short, State, View } from "../sold"

/** What the pages about a seller's part of an order say. The names are the back end's (docs/architecture/ORDER-PARTS.md). */
type Tone = "on" | "part" | "off" | "bad"
export const STATE: Record<State, string> = { waiting: "Not paid yet", ready: "To send", sent: "On its way", delivered: "Arrived", closed: "Finished", cancelled: "Cancelled" }
export const STATE_TONE: Record<State, Tone> = { waiting: "off", ready: "part", sent: "part", delivered: "on", closed: "on", cancelled: "off" }
export const VIEW: Record<View, string> = { ...STATE, returns: "Returns", all: "All" }
export const PARCEL: Record<Parcel["state"], string> = { asked: "Being written down", sent: "On its way", delivered: "Arrived", back: "Came back", cancelled: "Not sent" }
export const PARCEL_TONE: Record<Parcel["state"], Tone> = { asked: "part", sent: "part", delivered: "on", back: "bad", cancelled: "off" }
export const RETURN: Record<Return["state"], string> = { asked: "Asked for", agreed: "Agreed, not here yet", received: "Here, money on its way back", settled: "Paid back", refused: "Refused", withdrawn: "Taken back" }
export const RETURN_TONE: Record<Return["state"], Tone> = { asked: "part", agreed: "part", received: "part", settled: "on", refused: "off", withdrawn: "off" }
export const REFUND: Record<Refund["state"], string> = { asked: "On its way", done: "Paid back", refused: "Not paid back" }
export const REFUND_TONE: Record<Refund["state"], Tone> = { asked: "part", done: "on", refused: "bad" }
export const REASON: Record<string, string> = { mind: "Changed their mind", faulty: "It doesn’t work", wrong: "Something else came", damaged: "Damaged on the way", other: "Another reason" }
/** How the goods are, as the customer says it. */
export const CONDITION: Record<string, string> = { not_here: "They never came", unopened: "Not opened", opened: "Opened", damaged: "Damaged" }
const WHY: Record<string, string> = { return: "For goods that came back", "not-sent": "For goods that weren’t sent", goodwill: "Part of the price", dispute: "After a complaint", medusa: "Paid back in Medusa" }
export const whyOf = (why: string) => WHY[why] ?? why
/** The customer comes for the goods. The ways of delivery begin so in every shop (docs/architecture/DELIVERIES.md), and the shop's order page reads it the same way. */
export const picksUp = (x: { deliveryBy: string | null }) => /^pick up\b/i.test(x.deliveryBy ?? "")
/** The number a customer says, or the end of Medusa's own where there is none. */
export const orderOf = (x: Pick<Short, "number" | "order">) => `Order ${x.number ?? x.order.slice(-8)}`
export const piecesOf = (n: number) => `${n.toLocaleString("en")} ${n === 1 ? "piece" : "pieces"}`
