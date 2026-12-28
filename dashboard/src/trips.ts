import { APIError, type Endpoint } from "payload"
import { refuse } from "./access"
import { Away, askBackend, told } from "./backend"
import { atOf, type Now, personNow } from "./businesses"
import { PRIVATE } from "./orders"
import { NotReached, partOf } from "./part"
import { type Pieces, soldOn } from "./sold"
import { sent } from "./together"

/**
 * The trips that the Delivery Engine makes with a seller's goods (docs/architecture/DELIVERIES.md), beside the orders they
 * belong to. The back end books and follows them, and decides who may do what. This server only says who asks. Off until
 * BACKEND_PARTS names `delivery` too, beside `registry` and `parts`.
 */
export const tripsOn = () => soldOn() && (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("delivery")
const AWAY = "The deliveries can't be reached right now. Try again in a few minutes, and look first whether your last change is there."
export const { follow: followTrips } = partOf("delivery", { own: [], away: AWAY })

export type Status = "packed" | "ready_for_collection" | "handed_to_courier" | "out_for_delivery" | "failed_attempt" | "delivered" | "collected" | "returned_to_origin" | "cancelled"
/** Amounts are whole minor units. `at` of a load: when it was so, as the carrier says. */
export type Trip = { id: string; part: string; order: string; number: number | null; place: string; pickup: boolean; lines: Pieces[]; state: "asked" | "booked" | "cancelling" | "ended"; currency: string; charged: number; cost: number | null; differs: string[]; trouble: string | null; askedAt: string; bookedAt: string | null; endedAt: string | null
  groups: { id: string; lines: Pieces[]; status: Status | null; at: string | null; /** A person has to look. */ attention: boolean; /** Once the carrier has it. */ parcel: string | null }[] }

async function ask<T>(what: string, body: object, { who }: Now): Promise<T> {
  try { return await askBackend<T>(`delivery/${what}`, body, undefined, who) } catch (error) {
    if (!(error instanceof Away)) throw error
    if (error.words) throw new APIError(error.words, error.status, undefined, true)
    console.error(JSON.stringify({ event: "delivery_away", reason: told(error) }))
    throw new NotReached(AWAY)
  }
}
export const tripsOf = async (person: Now, at: object, part: string) => (await ask<{ trips: Trip[] }>("trips", { at, view: "all", part }, person)).trips
export const tripsInTrouble = (person: Now, at: object) => ask<{ trips: Trip[]; count: number }>("trips", { at, view: "trouble" }, person)
/** Whose goods the Delivery Engine carries, and under which name it knows the store. */
export const carriersIn = async (person: Now, at: object) => new Map((await ask<{ carriers: { place: string; channel: string }[] }>("carriers", { at }, person)).carriers.map((c) => [c.place, c.channel]))

export const tripsEndpoint: Endpoint = { path: "/trips/:what", method: "post", handler: async (req) => {
  const x = await sent(req), what = req.routeParams?.what, { state, person } = await personNow(req.headers)
  if (!tripsOn()) refuse("There is nothing here.", 404)
  if (state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  if (!person) return refuse("Sign in first", 401)
  const found = atOf(x.at), at = found && !("business" in found) ? found : refuse("There is no such page, or it isn't yours", 404)
  const go = async (to: string, body: object) => { await ask(to, { at, ...body }, person); return Response.json({ done: true }, { headers: PRIVATE }) }
  if (what === "book") return go("trips/book", { part: x.part })
  if (what === "again") return go("trips/again", { trip: x.trip })
  if (what === "cancel") return go("trips/cancel", { trip: x.trip })
  if (what === "carrier") {
    if (!("store" in at)) refuse("There is no such page, or it isn't yours", 404)
    const channel = typeof x.channel === "string" ? x.channel.trim() : null
    if (channel !== null && !/^[\w.-]{1,100}$/.test(channel)) refuse("The store's name there has letters, digits, dots and dashes, and no spaces", 400)
    return go("carriers/set", { place: x.seller, channel })
  }
  return refuse("Nothing we can do came with this", 404)
} }
