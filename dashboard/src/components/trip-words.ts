import type { Status, Trip } from "../trips"

/** What the pages say about the Delivery Engine's trips. The names are the back end's (docs/architecture/DELIVERIES.md). */
type Tone = "on" | "part" | "off" | "bad"
export const TRIP: Record<Trip["state"], string> = { asked: "Being booked", booked: "Booked", cancelling: "Being called off", ended: "Over" }
export const TRIP_TONE: Record<Trip["state"], Tone> = { asked: "part", booked: "on", cancelling: "part", ended: "off" }
export const STATUS: Record<Status, string> = { packed: "Packed", ready_for_collection: "Ready to be collected", handed_to_courier: "The carrier has it", out_for_delivery: "Out for delivery", failed_attempt: "Couldn’t be handed over, tried again", delivered: "Delivered", collected: "Collected by the customer", returned_to_origin: "Brought back", cancelled: "Called off" }
/** What Delivery HQ found different when it booked. */
const DIFFERS: Record<string, string> = { amount_differs: "The customer paid something else for delivery than it costs" }
export const differs = (what: string) => DIFFERS[what] ?? `Something differs from the order (${what.replaceAll("_", " ")})`
