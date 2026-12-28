import { headers } from "next/headers"
import type { Endpoint, Payload } from "payload"
import { refuse } from "./access"
import { whoAsks } from "./auth"
import { backendOf, type Who } from "./backend"
import { askDelivery, fetchNow, type Land, type Option, wayIn } from "./delivery"
import { PRIVATE } from "./orders"
import { currenciesOf } from "./profit"
import type { ForSeller } from "./sellers"
import { atPlace } from "./selling-offers"
import { sent } from "./together"

/**
 * How a seller's goods reach customers in one store, and what that costs (docs/architecture/DELIVERIES.md). The place
 * comes from the back end's answer about this person, and the back end asks again whether they may. Off until
 * BACKEND_PARTS names `delivery` beside `sellers`.
 */
const waysOn = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("delivery") && backendOf() !== null
export const mayWriteWays = (x: ForSeller) => x.may.includes("offers.edit")
/** The back end shows them to whoever sees the offers. */
export const seesWays = (x: ForSeller) => waysOn() && x.seller.place !== null && x.may.includes("offers.see")

const waysAt = async (place: string, who: Who) => (await askDelivery<{ options: Option[] }>("options", { at: { place }, place }, undefined, who)).options
export const waysOf = async (place: string) => waysAt(place, (await whoAsks(await headers())) ?? refuse("Sign in again.", 401))
/** Where customers of this store may pay, so where a seller can deliver, and the money there. */
export async function landsOf(payload: Payload, key: string): Promise<Land[]> {
  const [shop] = (await payload.find({ collection: "shops", where: { key: { equals: key } }, draft: true, depth: 0, limit: 1, overrideAccess: true, select: { selling: true } })).docs
  return ((shop?.selling?.checkoutCountries ?? []) as string[]).flatMap((c) => currenciesOf([c], []).map((currency) => ({ country: c.toUpperCase(), currency })))
}

export const sellingWaysEndpoint: Endpoint = { path: "/selling/:id/delivery", method: "post", handler: async (req) => {
  const x = await sent(req)
  if (!waysOn()) refuse("There is nothing here.", 404)
  const { place, x: at } = await atPlace(req.headers, req.routeParams?.id), who = (await whoAsks(req.headers)) ?? refuse("Sign in again.", 401)
  if (!seesWays(at) || !mayWriteWays(at)) refuse("You may not change the deliveries here. Ask the owner.", 403)
  const had = x.id === undefined ? undefined : (await waysAt(place, who)).find((o) => o.id === x.id) ?? refuse("There is no such way of delivery", 404)
  await askDelivery("options/save", { at: { place }, id: had?.id ?? null, ...wayIn(x, had, await landsOf(req.payload, at.store.key)), place }, undefined, who)
  await fetchNow(req.payload)
  return Response.json({ done: true }, { headers: PRIVATE })
} }
