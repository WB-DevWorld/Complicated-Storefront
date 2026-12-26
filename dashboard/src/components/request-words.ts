import type { Buyer, Channel, Kind, Missing, Stage, Step, Topic, WayBack } from "@/settings/support"
import type { LineStatus } from "../want-lines"

/** How the dashboard calls what customers send. */
export const TOPIC: Record<Topic, string> = { product: "A product, before buying", order: "An order", delivery: "Delivery or pick-up", payment: "Paying", return: "Sending something back, or a fault", other: "Something else" }
export const KIND: Record<Kind, string> = { question: "A question", return: "A request to return", quote: "A price for many pieces", wanted: "Something we don't have" }
export const STAGE: Record<Stage, string> = { asked: "Asked", agreed: "We agreed", refused: "We refused", arrived: "The goods arrived", refunded: "Paid back" }
export const WAY_BACK: Record<WayBack, string> = { brought: "The customer brings them", collected: "We collect them" }
export const STEP_WORDS: Record<Step, string> = { asked: "Not decided yet", buying: "We are buying it", coming: "On its way to us", here: "It is here", declined: "We can't get it" }
/** Where a line stands in ERPNext (want-lines.ts). */
export const LINE_WORDS: Record<LineStatus, string> = { new: "Not sent yet", waiting: "Waits for its product or a list", in_stock: "In stock there", on_order: "On a Material Request", arrived: "Arrived", told: "Customers were told", closed: "Closed without goods", lost: "ERPNext no longer has it" }
export const MISSING_WORDS: Record<Missing, string> = { back: "Sold out", version: "Another size, colour or kind", new: "Not in the shop yet" }
export const BUYER: Record<Buyer, string> = { retail: "Own use", bulk: "Many pieces", wholesale: "A business, or to sell again" }
export const CHANNEL: Record<Channel, string> = { web: "In the online shop", store: "In the store", phone: "By phone", chat: "In a chat" }
