import type { Kind, Stage, Topic, WayBack } from "@/settings/support"

/** How the dashboard calls what customers send. */
export const TOPIC: Record<Topic, string> = { product: "A product, before buying", order: "An order", delivery: "Delivery or pick-up", payment: "Paying", return: "Sending something back, or a fault", other: "Something else" }
export const KIND: Record<Kind, string> = { question: "A question", return: "A request to return", quote: "A price for many pieces" }
export const STAGE: Record<Stage, string> = { asked: "Asked", agreed: "We agreed", refused: "We refused", arrived: "The goods arrived", refunded: "Paid back" }
export const WAY_BACK: Record<WayBack, string> = { brought: "The customer brings them", collected: "We collect them" }
