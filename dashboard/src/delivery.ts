import type { Endpoint, Payload, PayloadRequest } from "payload"
import { regionsOf } from "@/lib/regions"
import { idOf, isStopped, owns, refuse } from "./access"
import { whoAsks } from "./auth"
import { amountOf, askOpening, moneyThere, openingOn, storeOfShop } from "./opening"
import { partOf } from "./part"
import { sent } from "./together"

/**
 * The ways of delivery and their prices in a shop that its business opened by itself. The back end keeps them and brings
 * them to Medusa, and decides by the person's own number whether they may (docs/architecture/DELIVERIES.md). Off until
 * BACKEND_PARTS names `delivery` beside `opening`.
 */
export const deliveryOn = () => openingOn() && (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("delivery")
/** The back end writes who changed what, and this brings it into the history here. */
export const { ask: askDelivery, follow: followDelivery, fetchNow } = partOf("delivery", { own: [], away: "The part of the platform that keeps deliveries doesn't answer now. Try again in a minute." })

export const WAYS = ["standard", "same-day", "next-day", "station", "rider", "pickup"] as const
export type Way = (typeof WAYS)[number]
export const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const
export type Weekday = (typeof WEEKDAYS)[number]
export type Option = { id: string; name: string; description: string | null; way: Way; country: string; /** None: the whole country. */ regions: string[]; currency: string; price: number; freeFrom: number | null; live: boolean; /** Order by then, such as 17:00, for the day that the way promises. */ before: string | null; /** Weekdays without delivery. */ off: Weekday[]; state: "asked" | "there" | "refused"; problem: string | null }
type Shop = { id: number; key: string; name: string; brand?: unknown }

const asker = async (req: PayloadRequest) => (await whoAsks(req.headers)) ?? refuse("Sign in again.", 401)
const optionsIn = async (req: PayloadRequest, of: { store: string; place: string }) => (await askOpening<{ options: Option[] }>("delivery/options", { at: { store: of.store }, place: of.place }, undefined, await asker(req))).options
const countryOf = async (payload: Payload, shop: Shop) => ((await payload.findByID({ collection: "brands", id: idOf(shop.brand) as number, depth: 0, overrideAccess: true })) as { country?: string | null }).country!.toUpperCase()

/** For the page. Null: this shop wasn't opened by its business. `currency` null: nothing can be sold in that country yet. */
export async function deliveriesOf(req: PayloadRequest, shop: Shop) {
  const of = await storeOfShop(req, shop)
  if (!of) return null
  const [options, country] = await Promise.all([optionsIn(req, of), countryOf(req.payload, shop)])
  return { options, country, currency: moneyThere(country) }
}

const line = (x: unknown, most: number, what: string) => (typeof x === "string" && x.trim().length <= most ? x.trim() : refuse(`${what} may have at most ${most} letters`, 400))
/** Where a shop or a seller can deliver, and in which money it costs there. */
export type Land = { country: string; currency: string }
/** What somebody typed about one way, or its switch, in full as the back end wants it. `had`: as it is now. */
export function wayIn(x: Record<string, unknown>, had: Option | undefined, lands: Land[]): Omit<Option, "id" | "state" | "problem"> {
  if (had && x.do === "switch") { const { id: _, state: _s, problem: _p, ...same } = had; return { ...same, live: x.live === true } }
  const { country, currency } = had ?? (lands.find((l) => l.country === x.country) ?? (lands.length === 1 && x.country === undefined ? lands[0]! : refuse("Choose the country from the list", 400))), all = regionsOf(country.toLowerCase())
  const way = WAYS.find((w) => w === x.way) ?? refuse("Choose what kind of delivery it is", 400), name = line(x.name, 200, "The name") || refuse("Write the name that customers see", 400)
  const chosen = Array.isArray(x.regions) ? x.regions : []
  if (x.where === "some" && !chosen.length) refuse("Choose at least one region, or the whole country", 400)
  if (!chosen.every((r) => all.includes(r as string))) refuse("Choose the regions from the list", 400)
  // Only a way that promises a day has an hour to order by.
  const before = (way === "same-day" || way === "next-day") && x.before ? (typeof x.before === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.before) ? x.before : refuse("Write the hour like 17:00", 400)) : null
  const days = Array.isArray(x.off) ? x.off : [], off = WEEKDAYS.filter((d) => days.includes(d))
  if (off.length !== days.length) refuse("Choose the days from the list", 400)
  if (off.length === WEEKDAYS.length) refuse("Leave at least one day with delivery, or switch this way off.", 400)
  const price = way === "rider" ? 0 : amountOf(x.price, currency, "Price"), free = amountOf(x.freeFrom, currency, "Free from")
  if (way !== "rider" && (typeof x.price !== "string" || !x.price.trim())) refuse("Write the price. When it costs nothing, write 0.", 400)
  return { name, description: line(x.words, 1000, "The words about it") || null, way, country, regions: x.where === "some" ? (chosen as string[]) : [], currency, price, freeFrom: free || null, before, off, live: had?.live ?? true }
}

const work: Endpoint = { path: "/:id/delivery", method: "post", handler: async (req) => {
  const id = Number(req.routeParams?.id), x = await sent(req)
  if (!Number.isSafeInteger(id) || !owns(req.user, id)) refuse("Only the shop's owner changes this.")
  if (!deliveryOn()) refuse("This isn't switched on here.", 409)
  if (isStopped(req.user, id)) refuse("The platform has suspended this company. You can look, and change nothing.")
  const shop = (await req.payload.find({ collection: "shops", where: { id: { equals: id } }, draft: true, depth: 0, limit: 1, overrideAccess: true })).docs[0] as Shop | undefined, of = shop ? await storeOfShop(req, shop) : null
  if (!shop || !of) return refuse("This shop wasn't opened here, so the platform owner looks after this.", 409)
  const had = x.id === undefined ? undefined : (await optionsIn(req, of)).find((o) => o.id === x.id) ?? refuse("There is no such way of delivery", 404)
  const country = await countryOf(req.payload, shop), currency = moneyThere(country)
  if (!had && !currency) refuse("Shops in this country can't sell yet.", 409)
  const now = wayIn(x, had, currency ? [{ country, currency }] : [])
  await askOpening("delivery/options/save", { at: { store: of.store }, id: had?.id ?? null, ...now, place: of.place }, undefined, await asker(req))
  await fetchNow(req.payload)
  return Response.json({ done: true })
} }
export const deliveryWork = work
