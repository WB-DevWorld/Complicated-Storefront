import type { Endpoint, Payload } from "payload"
import { refuse } from "./access"
import { fromOurPage } from "./auth"
import { atOf, businessesOn, type Now, personNow } from "./businesses"
import { askOffers as ask, type Offer, offersOn } from "./offers"
import { PRIVATE } from "./orders"
import { bytesOf, keptPicture } from "./pictures"
import { currenciesOf } from "./profit"
import { type ForSeller, myPlace, type Selling, sellerNow, sellersOn } from "./sellers"
import { sent } from "./together"

/**
 * What a seller writes about their own offers, and a store about its own goods (docs/architecture/OFFERS.md). Whether
 * this person may do this is asked at each request, and the place comes from that answer, never from the page.
 */
export type Mine = Omit<Offer, "versions"> & { versions: (Offer["versions"][number] & { /** What customers can still have. Null: not known. */ left: number | null })[]; /** When the shop was last asked. */ leftAt: string | null; state: "draft" | "live" | "paused" | "ended"; answer: string | null; stuck: boolean; changed: boolean }

/** Whoever may change offers sees them too. */
export const seesOffers = (x: ForSeller) => offersOn() && x.seller.place !== null && (x.may.includes("offers.see") || mayWrite(x))
export const mayWrite = (x: ForSeller) => x.may.includes("offers.edit")

export const offersFor = async (place: string) => (await ask<{ offers: Mine[] }>("list", { place })).offers
export const offerFor = (place: string, offer: string) => ask<Mine>("one", { place, offer })
/** The place where a store sells itself. `ours`: a company of the platform's owner, whose products come from the PIM. */
export type Own = { place: string; shop: string; name: string; ours: boolean; may: { edit: boolean; /** Without asking anybody. */ release: boolean }; /** Whether customers find anything of its own. */ sells: boolean }
export const ownOf = ({ who }: Now, at: object) => ask<Own>("own", at, undefined, who)
export const ownOn = () => offersOn() && businessesOn()
/** In which money and language an offer can be written here: what the store's own record says. */
export async function writtenIn(payload: Payload, key: string) {
  const [shop] = (await payload.find({ collection: "shops", where: { key: { equals: key } }, draft: true, depth: 0, limit: 1, overrideAccess: true, select: { selling: true } })).docs, s = shop?.selling
  return { currencies: currenciesOf(s?.checkoutCountries ?? [], []), language: String(s?.catalogueLanguage ?? s?.defaultLanguage ?? "en") }
}

/** 300 in a day fills a small shop, and one person can't fill the disk. Counted by this server alone, from its start. */
const MOST_A_DAY = 300, LARGEST = 15_000_000, added = new Map<string, { day: string; many: number }>()
function counted(place: string) {
  const day = new Date().toISOString().slice(0, 10), was = added.get(place), many = was?.day === day ? was.many + 1 : 1
  if (many > MOST_A_DAY) refuse("You added very many pictures today. Go on tomorrow.", 429)
  added.set(place, { day, many })
}

/** Whoever asks from a page of `/selling`, and the place where they sell, with what they may do there. */
export async function atPlace(headers: Headers, id: unknown): Promise<{ person: Selling; place: string; x: ForSeller }> {
  if (!await sellersOn()) refuse("There is nothing here.", 404)
  const now = await sellerNow(headers)
  if (now.state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  if (!now.person) return refuse("Sign in first", 401)
  if (typeof id !== "string" || !/^app_[0-9a-f-]{36}$/.test(id)) refuse("There is nothing here.", 404)
  const x = await myPlace(now.person, id as string), { seller } = x
  if (!seller.place || seller.state === "closed") return refuse("You have no place in this store now.", 409)
  return { person: now.person, place: seller.place, x }
}
type Desk = { person: Pick<Selling, "id" | "name">; place: string; store: string; /** The store itself: shows its goods without asking anybody. */ release?: (what: object) => Promise<object> }
async function seller(headers: Headers, id: unknown, only?: "see"): Promise<Desk> {
  if (!offersOn()) refuse("There is nothing here.", 404)
  const { person, place, x } = await atPlace(headers, id)
  if (only ? !seesOffers(x) : !mayWrite(x)) return refuse("You may not change the offers here. Ask the owner.", 403)
  return { person, place, store: x.store.key }
}
async function ownStore(headers: Headers, id: unknown, only?: "see"): Promise<Desk> {
  const at = ownOn() ? atOf(id) : null
  if (!at || !("store" in at)) return refuse("There is nothing here.", 404)
  const { state, person } = await personNow(headers)
  if (state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  if (!person) return refuse("Sign in first", 401)
  const { place, shop, ours, may } = await ownOf(person, at), name = person.name ?? "Somebody"
  if (!may.edit && !only) return refuse("You may not change the products here. Ask the owner.", 403)
  if (ours) return refuse("The products of this store come from the PIM. They are made and changed there.", 409)
  return { person: { id: person.who.id, name }, place, store: shop, release: (what) => ask("own/release", { ...at, name, ...what }, undefined, person.who) }
}
/** Only the parts that a page may send. The back end looks at what is in them. */
const part = (x: Record<string, unknown>, ...names: string[]) => Object.fromEntries(names.flatMap((n) => (x[n] === undefined ? [] : [[n, x[n]]])))

/** The same three doors for a seller in somebody's store and for a store that sells its own goods. */
const doors = (at: "/selling" | "/business", whose: typeof seller): Endpoint[] => [
  // The picture itself, not a form: one file, whose name nobody needs.
  { path: `${at}/:id/pictures`, method: "post", handler: async (req) => {
    if (!fromOurPage(req.headers) || req.headers.get("content-type") !== "application/octet-stream") refuse("This has to come from the dashboard's own page")
    const { place } = await whose(req.headers, req.routeParams?.id), big = () => refuse("This picture is too large. 15 MB is the most.", 413)
    if (!(Number(req.headers.get("content-length")) <= LARGEST)) big()
    counted(place)
    const data = Buffer.from(await req.arrayBuffer!())
    if (data.length > LARGEST) big()
    return Response.json({ hash: await keptPicture(req, data) }, { status: 201, headers: PRIVATE })
  } },
  { path: `${at}/:id/offers/:what`, method: "post", handler: async (req) => {
    const body = await sent(req), what = req.routeParams?.what, { person, place, store, release } = await whose(req.headers, req.routeParams?.id)
    if (what === "release" && release) return Response.json(await release(part(body, "offer", "revision")), { headers: PRIVATE })
    if (what === "move") return Response.json(await ask("move", { place, person, ...part(body, "offer", "revision", "to") }), { headers: PRIVATE })
    if (what !== "save") refuse("Nothing we can do came with this", 404)
    const said = (body.what ?? {}) as { pictures?: unknown }
    if (Array.isArray(said.pictures)) for (const hash of said.pictures.slice(0, 50)) if (typeof hash !== "string" || !await bytesOf(req.payload, hash)) refuse("One of the pictures is gone. Add it again.", 400)
    if (body.offer) return Response.json(await ask("save", { place, person, ...part(body, "offer", "revision", "what") }), { headers: PRIVATE })
    const { currencies, language } = await writtenIn(req.payload, store), currency = currencies.find((c) => c === body.currency) ?? currencies[0] ?? refuse("The store hasn't said yet in which countries it sells. Ask its staff.", 409)
    return Response.json(await ask("make", { place, person, currency, language, what: said }), { headers: PRIVATE })
  } },
  { path: `${at}/:id/offers/:offer/pictures/:hash`, method: "get", handler: async (req) => {
    const none = () => new Response(null, { status: 404 }), { id, offer, hash } = req.routeParams ?? {}
    const now = await whose(req.headers, id, "see").then(({ place }) => offerFor(place, String(offer))).catch(() => null)
    const bytes = now?.pictures?.includes(String(hash)) ? await bytesOf(req.payload, String(hash)) : null
    return bytes ? new Response(new Uint8Array(bytes), { headers: { ...PRIVATE, "content-type": "image/webp", "x-content-type-options": "nosniff" } }) : none()
  } },
]
export const sellingOfferEndpoints = [...doors("/selling", seller), ...doors("/business", ownStore)]
