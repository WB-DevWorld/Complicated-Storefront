import type { Endpoint, Payload, PayloadRequest } from "payload"
import type { SellersAsk } from "@/settings/sellers"
import { may, refuse } from "./access"
import { fromOurPage, sessionOf } from "./auth"
import { PRIVATE, shopsWithOrders } from "./orders"
import { keyOf, partOf } from "./part"
import { OF_SELLERS } from "./permissions"
import { drawnAgain } from "./pictures"
import { sent } from "./together"

/**
 * Sellers in a marketplace store (docs/architecture/SELLERS.md). The back end keeps them and holds the rules; off until
 * BACKEND_PARTS names `sellers`. Two kinds of people come here: a store's staff, whom access.ts knows, and those who
 * sell. The latter are no staff: this server only knows who they are, from their AccessLobby session, and the back end
 * decides whether they work for the seller they name.
 */
const { elsewhere, ask, change, follow } = partOf("sellers", { own: [], away: "The sellers can't be reached right now. Try again in a few minutes, and look first whether your last change is there." })
export { follow as followSellers }
/** This dashboard has no list of its own for them, so it needs no database to know. */
export const sellersOn = () => elsewhere(undefined as never)

export type State = "filling" | "waiting" | "refused" | "withdrawn" | "active" | "paused" | "suspended" | "closed"
export type Judge = "store" | "platform"
export type Settings = { open: boolean; checked_by: Judge; judged_by: Judge; trial: boolean; emails: boolean; /** Where emails go about what waits. Null: none. */ store_inbox: string | null; platform_inbox: string | null; commission: number | null; payout_days: number; new_payout_days: number; new_days: number; new_offers: number; new_orders: number; dispute_days: number; answer_days: number; appeal_days: number }
export type Terms = { id: number; version: number; words: string; lawyer: boolean; due_at: string; published_at: string }
export type Offer = Pick<Settings, "payout_days" | "new_payout_days" | "new_days"> & { commission: number | null }
export const DETAILS = ["name", "company", "registration", "tax", "country", "address", "contact", "email", "phone", "lang", "goods"] as const
export type Details = Record<(typeof DETAILS)[number], string | null>
/** `store`, `seller` and `place` are the registry's numbers. The last two come with the approval. */
type Seller = Details & { id: string; store: string; seller: string | null; place: string | null; number: number; state: State; stopped_by: Judge | null; lapsed: boolean; ended_by: "seller" | Judge | null; reason: string | null
  commission: number | null; payout_days: number | null; new_payout_days: number | null; new_days: number | null; sent_at: string | null; approved_at: string | null; created_at: string }
type Limits = { isNew: boolean; offers: number | null; orders: number | null }
type Step = { side: "seller" | "store" | "platform" | "system"; who: string | null; what: string; reason: string | null; at: string }
type Person = { person: string; /** Empty until they were here themselves. */ name: string | null; owner: boolean }
type Known = { terms: Terms | null; limits: Limits; agreed: { terms: number; version: number; name: string; at: string }[]; steps: Step[] }
export type Invited = { id: number; note: string | null; by_name?: string; expires_at: string }
type Listed = { settings: Settings; terms: Terms | null; invitations: Invited[]; sellers: { id: string; number: number; name: string | null; state: State; lapsed: boolean; goods: string | null; sentAt: string | null; approvedAt: string | null; createdAt: string }[] }
export type ForStore = Known & { people: Person[]; settings: Settings; seller: Seller & { limits: "lifted" | "kept" | null } }
/** `may`: what the person has here, by the names of backend/src/registry/rights.ts. An owner has all of them. */
export type ForSeller = Known & { /** The store pays its sellers out after the agreed days. Otherwise Paystack gives them their share with each payment. */ later: boolean; owner: boolean; may: string[]; seller: Seller; store: { key: string; name: string }; offer: Offer }

// ---- What customers and sellers don't agree about, and what buyers say. Amounts in whole minor units.
export type Side = "customer" | "seller" | "store" | "platform" | "system"
export type Dispute = { id: string; number: number; part: string; order_id: string; order_number: number | null; currency: string; about: "late" | "different" | "damaged" | "other"; state: "answering" | "judging" | "decided" | "appealed" | "over"; outcome: "withdrawn" | "agreed" | "judged" | null
  asked: number; offered: number | null; amount: number | null; decided_by: Judge | null; reason: string | null; /** Empty until whoever has to act was told. */ answer_by: string | null; due_at: string | null; customer_content: boolean; seller_content: boolean; paid_back: number | null; opened_at: string; ended_at: string | null; seller_name?: string | null }
export type Picture = { id: string; side: "customer" | "seller"; at: string }
export type Told = Dispute & { pictures: Picture[]; steps: { side: Side; who: string | null; what: string; words: string | null; amount: number | null; at: string }[] }
type Shown = "waiting" | "shown" | "refused"
export type Rating = { id: string; stars: number; words: string | null; words_state: Shown | null; words_reason: string | null; reply: string | null; reply_state: Shown | null; reply_reason: string | null; at: string; seller_name: string | null }
export type OwnRatings = { count: number; stars: number; ratings: Pick<Rating, "id" | "stars" | "words" | "reply" | "reply_state" | "reply_reason" | "at">[] }

// ---- Which shops are marketplaces

const FRESH = 60_000, markets = new Map<string, { is: boolean; at: number }>()
/** Which of these shops take other sellers. A shop with one seller shows no word about them, so an answer that doesn't come counts as no. */
export async function marketsAmong(keys: string[]): Promise<string[]> {
  if (!await sellersOn()) return []
  const old = keys.filter((k) => !(Date.now() - (markets.get(k)?.at ?? 0) < FRESH))
  try {
    for (let i = 0; i < old.length; i += 1000) {
      const some = old.slice(i, i + 1000), { shops } = await ask<{ shops: string[] }>("store/which", { shops: some })
      for (const k of some) markets.set(k, { is: shops.includes(k), at: Date.now() })
    }
  } catch { /* What was known before still counts, and part.ts has written down that nobody answered. */ }
  return keys.filter((k) => markets.get(k)?.is)
}
/** The marketplaces whose sellers this person looks after, or whose disputes they judge. */
export async function marketsOf(payload: Payload, user: unknown) {
  if (!await sellersOn()) return []
  const shops = await shopsWithOrders(payload, user, OF_SELLERS), are = new Set(await marketsAmong(shops.map((s) => s.key)))
  return shops.filter((s) => are.has(s.key))
}
export const takesSellers = async (payload: Payload, user: unknown) => (await marketsOf(payload, user)).length > 0

// ---- For a store's staff. Whoever calls these has checked that the person may see them.

export const sellersOf = (shop: string) => ask<Listed>("store/list", { shop })
export const sellerOf = (shop: string, id: string) => ask<ForStore>("store/one", { shop, id })

export const disputesOf = (shop: string) => ask<{ disputes: Dispute[]; judgedBy: Judge }>("store/disputes", { shop })
export type Letter = { key: string; side: "customer" | "seller"; what: string; at: string; state: "asking" | "nowhere" | "told" | "waiting" | "sending" | "sent" | "failed" | "unsure" }
export const disputeOf = (shop: string, id: string) => ask<Told & { judgedBy: Judge; letters: Letter[] }>("store/dispute", { shop, id })
export const ratingsOf = async (shop: string) => (await ask<{ ratings: Rating[] }>("store/ratings", { shop })).ratings

/** The part of a link after # never reaches a server by itself, so it stands in no log. */
const linked = (made: { token: string; expiresAt: string }) => ({ link: `${process.env.DASHBOARD_ORIGIN}/selling/invitation#${made.token}`, expiresAt: made.expiresAt })
/** Judging is a right of its own: whoever brings sellers in needn't decide against them, and a judge needn't see their papers. */
const STAFF = { settings: "sellers.manage", terms: "sellers.manage", invite: "sellers.manage", withdraw: "sellers.manage", decide: "sellers.manage", limits: "sellers.manage", judge: "sellers.judge", say: "sellers.judge", letter: "sellers.judge", "picture-drop": "sellers.judge", read: "sellers.judge" } as const
const isDone = (x: unknown): x is keyof typeof STAFF => typeof x === "string" && Object.hasOwn(STAFF, x), MINE = ["accept", "save", "agree", "send", "act", "answer", "picture-drop", "reply"]
/** A picture in a dispute, from this address alone: it is never in a list, a cache or the shop's own pictures. */
const shownAs = ({ data }: { data: string }) => new Response(new Uint8Array(Buffer.from(data, "base64")), { headers: { ...PRIVATE, "content-type": "image/webp", "x-content-type-options": "nosniff", "content-disposition": "inline; filename=picture.webp" } })
/** Large enough to see a crack, and small enough to keep. Drawing it again leaves out where and with what it was taken. */
const drawn = async (data: Buffer) => (await drawnAgain(data, 1600)).toString("base64"), PICTURE = 15_000_000
export const sellerEndpoints: Endpoint[] = [{ path: "/:id/disputes/:dispute/pictures/:picture", method: "get", handler: async (req) => {
  const { id, dispute, picture } = req.routeParams ?? {}, shop = Number(id)
  if (!req.user) return new Response(null, { status: 401 })
  if (!Number.isSafeInteger(shop) || !may(req.user, shop, "sellers.judge") || !await sellersOn()) return new Response(null, { status: 404 })
  return shownAs(await ask("store/picture", { shop: await keyOf(req.payload, shop), id: dispute, picture }))
} }, { path: "/:id/sellers/:what", method: "post", handler: async (req) => {
  if (!req.user) return new Response(null, { status: 401 })
  const shop = Number(req.routeParams?.id), { shop: _, person: __, ...body } = await sent(req), what = req.routeParams?.what
  if (!isDone(what)) return refuse("Nothing we can do came with this", 404)
  if (!Number.isSafeInteger(shop) || !may(req.user, shop, STAFF[what])) refuse(STAFF[what] === "sellers.judge" ? "You may not judge disputes in this store. Ask its owner." : "You may not look after the sellers of this store. Ask its owner.")
  if (!await sellersOn()) refuse("This store takes no sellers.", 409)
  const { id, name, person: account, platform } = req.user
  const done = await change<object>(req, shop, `store/${what}`, { ...body, person: { id, name, account, platform: platform === true } })
  return Response.json(what === "invite" ? linked(done as never) : done, { headers: PRIVATE })
} }]

/** The same as the button "Make a link", for whoever asked in the shop (joining.ts). The caller has checked that the person may. */
export const inviteSeller = async (req: PayloadRequest, shop: number, words: string) => { const { id, name, person: account, platform } = req.user!; return linked(await change(req, shop, "store/invite", { note: words, person: { id, name, account, platform: platform === true } })) }

// ---- For those who sell

const as = (person: { id: string; name: string | null }) => ({ id: person.id, name: person.name?.trim().slice(0, 300) || "No name yet" })
/** Who asks, from their own session. */
export async function sellerNow(headers: Headers) { const session = await sessionOf(headers); return session.state === "active" ? { state: session.state, person: as(session.person) } : { state: session.state, person: null } }
export type Selling = NonNullable<Awaited<ReturnType<typeof sellerNow>>["person"]>
export const mineOf = async (person: Selling) => (await ask<{ sellers: { id: string; store: string; storeName: string; name: string | null; state: State; place: string | null }[] }>("mine/list", { person })).sellers
export const myPlace = (person: Selling, id: string) => ask<ForSeller>("mine/one", { person, id })

export const myDisputes = async (person: Selling, id: string) => (await ask<{ disputes: Dispute[] }>("mine/disputes", { person, id })).disputes
export const myDispute = (person: Selling, id: string, dispute: string) => ask<Told>("mine/dispute", { person, id, dispute })
export const myRatings = (person: Selling, id: string) => ask<OwnRatings>("mine/ratings", { person, id })

/** Who asks from a page of those who sell, or why nobody can say. */
async function whoSells(headers: Headers) {
  if (!await sellersOn()) refuse("There is nothing here.", 404)
  const now = await sellerNow(headers)
  if (now.state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  return now.person ?? refuse("Sign in first", 401)
}
/** The picture itself, not a form: one file, whose name nobody needs. */
export const sellingPictures: Endpoint[] = [{ path: "/selling/:id/disputes/:dispute/pictures", method: "post", handler: async (req) => {
  const { id, dispute } = req.routeParams ?? {}, big = () => refuse("This picture is too large. 15 MB is the most.", 413)
  if (!fromOurPage(req.headers) || req.headers.get("content-type") !== "application/octet-stream") refuse("This has to come from the dashboard's own page")
  const person = await whoSells(req.headers)
  if (!(Number(req.headers.get("content-length")) <= PICTURE)) big()
  // Before a stranger can make this server draw anything.
  await myDispute(person, String(id), String(dispute))
  const data = Buffer.from(await req.arrayBuffer!())
  if (data.length > PICTURE) big()
  return Response.json(await ask<object>("mine/picture-add", { person, id, dispute, data: await drawn(data) }), { status: 201, headers: PRIVATE })
} }, { path: "/selling/:id/disputes/:dispute/pictures/:picture", method: "get", handler: async (req) => {
  const { id, dispute, picture } = req.routeParams ?? {}
  return shownAs(await ask("mine/picture", { person: await whoSells(req.headers), id, dispute, picture }))
} }]

/** All that somebody who sells can press. `req.user` is empty for most of them, and never asked here. */
export const sellingEndpoint: Endpoint = { path: "/selling/:what", method: "post", handler: async (req) => {
  const { person: _, ...body } = await sent(req), what = req.routeParams?.what, now = await sellerNow(req.headers)
  if (!await sellersOn()) refuse("There is nothing here.", 404)
  // Whoever has a link may read what it offers, before they sign in.
  if (what === "look") return Response.json({ ...await ask<object>("mine/look", body), session: now.state, person: now.person?.name ?? null }, { headers: PRIVATE })
  const act = MINE.find((x) => x === what) ?? refuse("Nothing we can do came with this", 404)
  if (now.state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  if (!now.person) refuse("Sign in first", 401)
  return Response.json(await ask<object>(`mine/${act}`, { ...body, person: now.person }), { headers: PRIVATE })
} }

// ---- For customers, whom the shop's server has signed in

const DOORS = { order: "order", open: "dispute/open", act: "dispute/act", picture: "dispute/picture", "picture-add": "dispute/picture/add", "picture-drop": "dispute/picture/drop", rate: "rate", unrate: "unrate" } as const
export const forCustomer = async (x: SellersAsk) => { const { do: what, ...body } = x; if ("data" in body) body.data = await drawn(Buffer.from(body.data, "base64")); return ask<object>(`customer/${DOORS[what]}`, "act" in body ? { ...body, act: undefined, do: body.act } : body) }
