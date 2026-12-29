import type { Endpoint, Payload, PayloadRequest } from "payload"
import type { JoinAsk, JoinTold, Kind } from "@/settings/joining"
import { isOwner, may, refuse } from "./access"
import { Away, askBackend } from "./backend"
import { note } from "./history"
import { countriesPaid, moneyThere, openingOn } from "./opening"
import { PRIVATE } from "./orders"
import { keyOf, partOf } from "./part"
import { linkToOpen } from "./people"
import { NotTaken } from "./requests"
import { inviteSeller, marketsAmong } from "./sellers"
import { sent, together } from "./together"

/**
 * Businesses that ask, on a page of a shop that anybody can open, to sell there or to open a store of their own
 * (docs/architecture/ASKING-TO-JOIN.md). The back end keeps the requests; off until BACKEND_PARTS names `joining`, and
 * then off in every shop until the platform's owner switches it on there. A yes makes the same one-time link that staff
 * could always make under Sellers or Open a new shop. No email leaves: staff send the link themselves.
 */
const { asked, ask, follow, fetchNow } = partOf("joining", { own: [], away: "The requests can't be reached right now. Try again in a few minutes, and look first whether your last change is there." })
export { asked as joiningOn, follow as followJoining }

type Takes = { sell: boolean; store: boolean }
export type Asking = { id: number; shop: string; kind: Kind; business: string; country: string; state: "waiting" | "yes" | "no"; at: string }
export type AskingOne = Asking & { email: string; sells: string; lang: string; brand: number | null; answeredAt: string | null }

/** Switched on, and possible at all: other businesses sell only in a marketplace, and open stores only when that is on here. */
const really = async (shop: string, t: Takes): Promise<Takes> => ({ sell: t.sell && (await marketsAmong([shop])).length > 0, store: t.store && openingOn() })
/** One thing the shop's server says. */
export async function fromJoiner(payload: Payload, x: JoinAsk): Promise<JoinTold> {
  if (!(await payload.count({ collection: "shops", overrideAccess: true, where: { and: [{ key: { equals: x.shop } }, { _status: { equals: "published" } }] } })).totalDocs) throw new NotTaken(404, "This dashboard doesn't know the shop")
  const say = async (x: JoinAsk) => (await askBackend<{ takes: Takes }>("joining/ask", x).catch((error: unknown) => { throw error instanceof Away && error.words ? new NotTaken(error.status, error.words) : error })).takes
  const takes = await really(x.shop, await say({ do: "look", shop: x.shop }))
  if (x.do === "keep") { if (!takes[x.request.kind]) throw new NotTaken(404, "This shop doesn't take such requests"); await say(x) }
  return { ...takes, countries: takes.store ? countriesPaid() : [] }
}

// ---- For staff. Whoever calls these has checked that the person may see them.
export const askingToSell = (shop: string) => ask<{ takes: Takes; requests: Asking[] }>("list", { shop })
/** Over every shop, for the platform's owner alone. */
export const askingForStores = async () => (await ask<{ requests: Asking[] }>("stores", {})).requests
/** Whoever may answer a request may see it: the store's own staff for its sellers, and only the platform's owner for a store of their own. */
const mayAnswer = (user: unknown, shop: number, kind: Kind) => (kind === "store" ? isOwner(user) : may(user, shop, "sellers.manage"))
const reach = async (req: PayloadRequest, shop: number, id: number) => { const r = await ask<AskingOne>("one", { shop: await keyOf(req.payload, shop), id }); return mayAnswer(req.user, shop, r.kind) ? r : refuse("There is no such request in this shop. It may have been deleted.", 404) }
/** Everything about one. Called only for somebody who is about to see it, so it writes that down first. */
export async function askingOne(req: PayloadRequest, shop: number, id: number) {
  const r = await reach(req, shop, id)
  await note(req, { shop, what: "saw request", words: `Looked at request ${id} to ${r.kind === "sell" ? "sell here" : "open a store"}` })
  return r
}

type Brand = { id: number; name: string; status: string; country?: string | null; opens?: boolean | null }
const all = { depth: 0, overrideAccess: true } as const
const plain = (name: string) => name.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase()
/** Companies that are here already under this name. The owner says whether it is one of them. */
export async function sameName(payload: Payload, name: string, req?: PayloadRequest): Promise<Brand[]> {
  const { docs } = await payload.find({ ...all, collection: "brands", pagination: false, select: { name: true, company: true, status: true, country: true, opens: true }, req })
  return docs.filter((b) => plain(b.name) === plain(name) || (b.company && plain(b.company) === plain(name)))
}

/** As the note of the invitation, which has less room. */
const noted = (name: string) => name.slice(0, 80).trim()
/**
 * The platform's owner lets a company open stores. This does what they would do by hand under Brands and Open a new shop,
 * in one step. One after the other (`together`), and the company is written down at the request before anybody else's
 * turn, so pressing twice, or two owners at once, never makes two companies.
 */
async function openTo(req: PayloadRequest, shop: number, id: number, chosen: unknown) {
  if (!openingOn()) refuse("Companies can't open shops here yet: docs/architecture/OPENING-A-STORE.md says what comes first.", 409)
  const key = await keyOf(req.payload, shop)
  return together(req, async (user) => {
    if (!isOwner(user)) refuse("Only the platform owner approves who opens shops")
    const r = await ask<AskingOne>("one", { shop: key, id })
    if (r.kind !== "store") refuse("This business asked for something else.", 409)
    const { payload } = req, find = (id: number) => payload.findByID({ ...all, collection: "brands", id, disableErrors: true, req }) as Promise<Brand | null>
    let brand = r.brand === null ? null : await find(r.brand)
    if (!brand) {
      const same = await sameName(payload, r.business, req), there = same.find((b) => b.id === chosen)
      if (same.length && !there && chosen !== "new") refuse("A company with this name is here already. Look at it, and choose whether it is the same.", 409)
      if (!moneyThere(there?.country || r.country)) refuse("Nobody can be paid in this country yet, so a shop there could never sell. Leave the request, and answer when that has changed.", 409)
      if (there && !["active", "draft"].includes(there.status)) refuse(`${there.name} is ${there.status}. Look at it under Brands first.`, 409)
      const may = { status: "active", opens: true } as const
      brand = (there ? await payload.update({ ...all, collection: "brands", id: there.id, data: { ...may, country: there.country || r.country }, req }) : await payload.create({ ...all, collection: "brands", data: { name: r.business, country: r.country, ...may }, req })) as Brand
    }
    // A second link takes the place of the first one, when nobody has used that yet.
    if (r.state === "yes") await payload.update({ ...all, collection: "invitations", where: { and: [{ brand: { equals: brand.id } }, { note: { equals: noted(r.business) } }, { usedAt: { exists: false } }, { withdrawnAt: { exists: false } }] }, data: { withdrawnAt: new Date().toISOString() }, req })
    const made = await linkToOpen(req, user, brand.id, noted(r.business))
    await ask("answer", { shop: key, person: { id: req.user!.id, name: req.user!.name }, id, do: "yes", brand: brand.id })
    return made
  })
}

/** What staff press: /api/shops/<number>/joining/<what>. */
export const joiningEndpoints: Endpoint[] = [{ path: "/:id/joining/:what", method: "post", handler: async (req) => {
  if (!req.user) return new Response(null, { status: 401 })
  const shop = Number(req.routeParams?.id), what = (["takes", "yes", "no", "remove"] as const).find((x) => x === req.routeParams?.what) ?? refuse("Nothing we can do came with this", 404), body = await sent(req), id = Number(body.id)
  if (!asked()) refuse("There is nothing here.", 404)
  if (!Number.isSafeInteger(shop) || !(isOwner(req.user) || may(req.user, shop, "sellers.manage"))) refuse("You may not look after who joins this store. Ask its owner.")
  const person = { id: req.user.id, name: req.user.name }, change = async (to: string, more: object) => { await ask(to, { shop: await keyOf(req.payload, shop), person, ...more }); await fetchNow(req.payload) }
  const done = (x: object = { done: true }) => Response.json(x, { headers: PRIVATE })
  if (what === "takes") {
    if (!isOwner(req.user)) refuse("Only the platform owner switches this on and off.")
    if (typeof body.sell !== "boolean" || typeof body.store !== "boolean") refuse("Say what businesses may ask for", 400)
    await change("takes", { sell: body.sell, store: body.store })
    return done()
  }
  if (!Number.isSafeInteger(id) || id < 1) refuse("Nothing we can do came with this", 400)
  const r = await reach(req, shop, id)
  if (what !== "yes") { await change("answer", { id, do: what }); return done() }
  if (r.kind === "store") { const made = await openTo(req, shop, id, body.brand); await fetchNow(req.payload); return done(made) }
  // The invitation first: when the store can't take anybody now, it says why, and the request still waits.
  const made = await inviteSeller(req, shop, noted(r.business))
  await change("answer", { id, do: "yes" })
  return done(made)
} }]
