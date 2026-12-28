import type { Endpoint, Payload } from "payload"
import { may, refuse } from "./access"
import { backendOf } from "./backend"
import { PRIVATE } from "./orders"
import { keyOf, partOf } from "./part"
import { bytesOf } from "./pictures"
import { sent } from "./together"

/**
 * What other businesses want to sell in a shop. The back end keeps it (docs/architecture/OFFERS.md), and nothing of it
 * is shown before a person of the shop has looked. This file asks who may. Off until BACKEND_PARTS names `catalogue`.
 */
export const offersOn = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("catalogue") && backendOf() !== null
const part = partOf("catalogue", { own: [], away: "The sellers' offers can't be reached right now. Try again in a few minutes, and look first whether your last change is there." }), { ask, change } = part
export const followOffers = part.follow, askOffers = part.ask

type Version = { id: string; choice?: string; barcode?: string; code: string | null; /** Whole minor units. */ price: number | null; stock: number | null; off: boolean; released: boolean }
export type Offer = { id: string; seller: string; handle: string; language: string; currency: string; name?: string; description?: string; brand?: string; pictures?: string[]; asked: string; revision: number; versions: Version[] }
/** What shoppers see of it now. */
export type Shown = { title: string; description: string | null; brand: string | null; pictures: string[]; versions: { id: string; choice: string | null; barcode: string | null; price: number }[] }

/** The longest waiting first. Whoever calls these has checked that the person may see them. */
export const waitingIn = async (payload: Payload, shop: number) => (await ask<{ offers: Offer[] }>("waiting", { shop: await keyOf(payload, shop) })).offers
export const offerIn = async (payload: Payload, shop: number, offer: string) => ask<{ offer: Offer; shown: Shown | null }>("look", { shop: await keyOf(payload, shop), offer })

const isOffer = (x: unknown): x is string => typeof x === "string" && x.length <= 60, OFF = "Other businesses can't sell here yet. The platform owner switches it on."
export const offerEndpoints: Endpoint[] = [
  { path: "/:id/offers", method: "post", handler: async (req) => {
    if (!req.user) return new Response(null, { status: 401 })
    const shop = Number(req.routeParams?.id), { do: act, offer, revision, words } = await sent(req)
    if (!Number.isSafeInteger(shop) || !may(req.user, shop, "offers.decide")) refuse("You may not decide what other businesses sell in this shop. Ask its owner.")
    if (!offersOn()) refuse(OFF, 409)
    if ((act !== "release" && act !== "return") || !isOffer(offer) || !Number.isSafeInteger(revision)) refuse("Nothing we can do came with this", 400)
    return Response.json(await change(req, shop, "decide", { offer, revision, release: act === "release", ...(act === "return" ? { words } : {}) }), { headers: PRIVATE })
  } },
  // A seller's picture is no picture of the shop. It opens only as a part of an offer that waits here.
  { path: "/:id/offers/:offer/pictures/:hash", method: "get", handler: async (req) => {
    if (!req.user) return new Response(null, { status: 401 })
    const shop = Number(req.routeParams?.id), { offer, hash } = req.routeParams ?? {}, none = () => new Response(null, { status: 404 })
    if (!Number.isSafeInteger(shop) || !may(req.user, shop, "offers.decide") || !offersOn() || !isOffer(offer)) return none()
    const now = await offerIn(req.payload, shop, offer).catch(() => null)
    if (!now || ![...(now.offer.pictures ?? []), ...(now.shown?.pictures ?? [])].includes(String(hash))) return none()
    const bytes = await bytesOf(req.payload, String(hash))
    return bytes ? new Response(new Uint8Array(bytes), { headers: { ...PRIVATE, "content-type": "image/webp", "x-content-type-options": "nosniff" } }) : none()
  } },
]
