import { createHash } from "node:crypto"
import { sql } from "@payloadcms/db-postgres"
import { APIError, type Endpoint, type Payload, type PayloadRequest } from "payload"
import { isOwner, refuse } from "./access"
import { whoAsks } from "./auth"
import { Away, askBackend, backendOf, told, type Who } from "./backend"
import { note } from "./history"
import { PRIVATE } from "./orders"
import { NotReached } from "./part"
import { partnersElsewhere } from "./partners"
import { elsewhere } from "./service"
import { atOnce, sent } from "./together"

/**
 * One person's data: found, copied and erased, for the platform's owner alone (docs/architecture/ONE-PERSONS-DATA.md).
 * The back end answers for its areas, this file for the dashboard's own lists. Off until BACKEND_PARTS names `privacy`.
 */
export const privacyOn = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("privacy") && backendOf() !== null

/** As in backend/src/platform/somebody.ts. */
export type Held = { what: string; shop: string | null; stays: { why: string; again: boolean } | null; facts: Record<string, unknown> }
export type Found = { areas: Record<string, { print: string; held: Held[] }>; orders: { number: number | null; shop: string | null; placedAt: string }[] }
export type Erased = Record<string, { gone: number; stays: Held[] } | { failed: string }>
type Of = { shop: string | null; emails: string[]; phones: string[]; person: string | null }
type Mine = { held: Held; take: () => Promise<unknown> }
type Row = Record<string, any>
const OWN = "dashboard", CHANGED = "Something changed here since you looked. Look again, and then decide.", LONG = 20_000

/** The same ways as `waysOf` in backend/src/privacy/privacy.service.ts; tests/privacy.test.ts tries both with one number. */
function waysOf(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^00/, ""), home = /^(?:233|0)(\d{9})$/.exec(digits)?.[1]
  return home ? [`233${home}`, `0${home}`, `00233${home}`, `2330${home}`] : [digits, `00${digits}`]
}
const list = (x: string[]) => sql`(${sql.join(["", ...x].map((v) => sql`${v}`), sql`, `)})`
const printOf = (held: Held[]) => createHash("sha256").update(JSON.stringify(held.filter((h) => !h.stays))).digest("hex")

/**
 * What this dashboard itself holds. A list that was moved to the back end stays here unused, and the back end knows it by
 * its count and times (part.ts). So its lines are emptied and not deleted, or the move would count as undone.
 */
async function mine(payload: Payload, req: Partial<PayloadRequest>, of: Of): Promise<Mine[]> {
  const db = (payload.db as unknown as { sessions: Record<string, { db: { execute: (q: unknown) => Promise<{ rows: Row[] }> } }> }).sessions[String(req.transactionID)]!.db
  const ask = async (q: unknown) => (await db.execute(q)).rows, emails = list(of.emails.map((e) => e.toLowerCase())), phones = list(of.phones.flatMap(waysOf)), here = of.shop === null ? sql`true` : sql`s.key = ${of.shop}`
  const [requestsMoved, partnersMoved] = [await elsewhere(payload), await partnersElsewhere(payload)], all: Mine[] = []
  const requests = await ask(sql`select r.*, s.key from requests r join shops s on s.id = r.shop_id where ${here} and ((r.email <> '' and lower(r.email) in ${emails}) or (r.phone <> '' and regexp_replace(r.phone, '[^0-9]', '', 'g') in ${phones})) order by r.id for update of r`)
  for (const r of requests) {
    const messages = await ask(sql`select "from", words, created_at from request_messages where request_id = ${r.id} order by id`), underWay = !requestsMoved && r.kind === "return" && ["agreed", "arrived", "refunded"].includes(r.stage) && r.state !== "closed"
    all.push({ held: { what: requestsMoved ? "The old copy of a question, return or wish" : "A question, return or wish", shop: r.key, stays: underWay ? { why: "The return isn't finished. It goes once the goods are here and paid back, and the request is closed.", again: true } : null,
      facts: { number: r.ref, kind: r.kind, about: r.topic, state: r.state, name: r.name, email: r.email, phone: r.phone, product: r.product_title, order: r.order, place: r.place, sent: r.created_at, messages: messages.map((m) => ({ from: m.from === "customer" ? "you" : m.from === "staff" ? "the shop" : "a note of the shop", at: m.created_at, words: m.words })) } },
    take: async () => {
      if (requestsMoved) { await ask(sql`update request_messages set words = 'Erased' where request_id = ${r.id}`); await ask(sql`update requests set name = 'Erased', email = null, phone = null, place = null where id = ${r.id}`); return }
      await payload.delete({ collection: "request-messages", where: { request: { equals: r.id } }, overrideAccess: true, req }); await payload.delete({ collection: "requests", id: r.id, overrideAccess: true, req })
    } })
  }
  for (const p of await ask(sql`select r.*, s.key from referrers r join shops s on s.id = r.shop_id where ${here} and r.email <> '' and lower(r.email) in ${emails} order by r.id for update of r`))
    all.push({ held: { what: partnersMoved ? "The old copy of a referral partner" : "A referral partner", shop: p.key, stays: null, facts: { code: p.code, name: p.name, email: p.email, until: p.until, note: p.note, since: p.created_at } },
      take: () => (partnersMoved ? ask(sql`update referrers set name = 'Erased', email = null, note = null where id = ${p.id}`) : payload.delete({ collection: "referrers", id: p.id, overrideAccess: true, req })) })
  // Of no single shop, so only when every shop is asked about.
  if (of.shop === null) for (const s of await ask(sql`select name, email, person, created_at from staff where person = ${of.person ?? ""} or (email <> '' and lower(email) in ${emails}) order by id`))
    all.push({ held: { what: "Works in this dashboard", shop: null, stays: { why: "It lets them work here. Delete them under Staff first. Their name stays in the history of what they did.", again: true }, facts: { name: s.name, email: s.email, number: s.person, since: s.created_at } }, take: async () => {} })
  return all
}

async function there<T>(what: string, body: object, who: Who): Promise<T> {
  try { return await askBackend<T>(`privacy/${what}`, body, LONG, who) } catch (error) {
    if (!(error instanceof Away)) throw error
    if (error.words) throw new APIError(error.words, error.status, undefined, true)
    console.error(JSON.stringify({ event: "privacy_away", reason: told(error) }))
    throw new NotReached(what === "erase" ? "The back end or Medusa didn't answer, so nobody knows yet what went. Look again in a few minutes." : "The back end or Medusa can't be reached right now, so the answer would not be whole. Try again in a few minutes.")
  }
}

const NUMBER = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
function ofIn(x: Record<string, unknown>): Of {
  const text = (k: string) => (typeof x[k] === "string" ? x[k].trim() : ""), email = text("email").toLowerCase(), phone = text("phone"), person = text("person").toLowerCase()
  if (!email && !phone && !person) refuse("Write an email address, a phone number or a person's number.", 400)
  if (email && (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || email.length > 254)) refuse("This is not an email address.", 400)
  if (phone && (!/^[+\d][\d\s().-]{5,38}$/.test(phone) || phone.replace(/\D/g, "").length < 7)) refuse("Write the whole phone number, in digits.", 400)
  if (person && !NUMBER.test(person)) refuse("A person's number has 32 letters and digits and four lines between them. It stands on their Identity page at AccessLobby.", 400)
  return { shop: text("shop") || null, emails: email ? [email] : [], phones: phone ? [phone] : [], person: person || null }
}

/** Sent as POST, so that nobody's email or phone stands in an address or a log. */
export const privacyEndpoint: Endpoint = { path: "/privacy/:what", method: "post", handler: async (req) => {
  if (!req.user) return new Response(null, { status: 401 })
  if (!privacyOn() || !isOwner(req.user)) refuse("There is nothing here.", 404)
  const x = await sent(req), what = req.routeParams?.what, of = ofIn(x), { payload } = req, who = await whoAsks(req.headers) ?? refuse("We can't check your sign-in right now. Please try again in a minute.", 503), done = (body: object) => Response.json(body, { headers: PRIVATE })
  // A move may begin with this very question. Finished first, or the back end would answer before it holds the lists.
  await elsewhere(payload); await partnersElsewhere(payload)
  if (what === "find") {
    const { areas, orders } = await there<Found>("find", { of }, who), own = await atOnce(payload, async (r) => (await mine(payload, r, of)).map((m) => m.held))
    // Without whom: this line stays for good.
    await note(req, { what: "privacy", words: "Looked up what is kept of one person" })
    return done({ areas: { [OWN]: { print: printOf(own), held: own }, ...areas }, orders })
  }
  if (what !== "erase") refuse("There is nothing here.", 404)
  const { [OWN]: seen, ...prints } = Object(x.prints) as Record<string, unknown>, erased: Erased = await there<Erased>("erase", { of, prints, by: { id: req.user!.id, name: req.user!.name } }, who)
  erased[OWN] = await atOnce(payload, async (r) => {
    const all = await mine(payload, r, of), held = all.map((m) => m.held)
    if (printOf(held) !== seen) return { failed: CHANGED }
    for (const m of all) if (!m.held.stays) await m.take()
    const stays = held.filter((h) => h.stays)
    return { gone: held.length - stays.length, stays }
  }).catch((error: unknown) => {
    // The back end's part went already, so its answer must still be shown. Without the message: a database's own can quote a row.
    console.error(JSON.stringify({ event: "erasing_failed", area: OWN, reason: (error as Error).name }))
    return { failed: "It didn't work for this dashboard's own lists, and nothing of them went. Look again, and then try once more." }
  })
  const gone = Object.values(erased).reduce((n, e) => n + ("gone" in e ? e.gone : 0), 0)
  await note(req, { what: "privacy", words: `Erased what is kept of one person: ${gone === 1 ? "1 thing" : `${gone} things`}` })
  return done({ areas: erased })
} }
