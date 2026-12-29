import { forStaff } from "./called"
import { randomInt } from "node:crypto"
import { sql } from "@payloadcms/db-postgres"
import type { CollectionConfig, Endpoint, Payload, PayloadRequest, Where } from "payload"
import { type AskRequest, type Sought, BUYERS, type Channel, CHANNELS, KINDS, type Mail, MESSAGE, MISSING, type NewRequest, REF, STAGES, type Stage, STATES, type State, type Talk, TOPICS, WAYS_BACK } from "@/settings/support"
import { idOf, isOwner, may, nobody, owns, refuse, sees, shopsWith } from "./access"
import { Away, askBackend } from "./backend"
import { note } from "./history"
import { worksIn } from "./people"
import { madeRoles, roleIn, works } from "./rights"
import { askService, changeThere, elsewhere, keyOf } from "./service"
import { atOnce, sent } from "./together"
import { attach, awaited, leave, tellBack, wantedOf } from "./wants"

/**
 * What customers ask a shop: questions before and after buying, requests to return, and prices for many
 * pieces. The shop's server sends them here, and staff answer them on one page. Both lists hold names,
 * emails and customers' words, so the ordinary API gives them to nobody: everything goes through this
 * file, which asks for the permission in that shop and writes down who looked.
 * With BACKEND_PARTS=service the back end keeps the lists, and this file asks it (service.ts).
 * Nothing here changes an order, takes goods back or pays money. How it works: docs/architecture/CUSTOMER-SUPPORT.md.
 */
const closed = { create: nobody, read: nobody, update: nobody, delete: nobody }
const choice = (list: readonly string[]) => list.map((value) => ({ value, label: value }))
export const Requests: CollectionConfig = {
  slug: "requests", admin: { hidden: true }, access: closed, disableDuplicate: true, lockDocuments: false,
  fields: [
    { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true },
    { name: "ref", type: "text", required: true, unique: true, index: true },
    { name: "kind", type: "select", required: true, options: choice(KINDS) },
    { name: "topic", type: "select", required: true, options: choice(TOPICS) },
    { name: "state", type: "select", required: true, index: true, options: choice(STATES) },
    { name: "stage", type: "select", options: choice(STAGES) },
    /** The day staff agreed to a return, and how its goods come back. */
    { name: "agreedAt", type: "date" }, { name: "wayBack", type: "select", options: choice(WAYS_BACK) },
    { name: "urgent", type: "checkbox", defaultValue: false },
    { name: "name", type: "text", required: true }, { name: "email", type: "text", index: true }, { name: "phone", type: "text" },
    { name: "lang", type: "text", required: true }, { name: "country", type: "text", required: true },
    { name: "product", type: "text" }, { name: "productTitle", type: "text" },
    { name: "order", type: "text", index: true }, { name: "orderOwn", type: "checkbox", defaultValue: false },
    { name: "assigned", type: "relationship", relationTo: "staff", index: true },
    /** Since when the customer waits for us. Empty while nobody does. */
    { name: "waits", type: "date", index: true }, { name: "firstAnswer", type: "date" }, { name: "closedAt", type: "date" },
    { name: "helped", type: "checkbox", defaultValue: null as never },
    // Only for something the shop doesn't have (wants.ts). `told`: they heard that it is back. `gone`: they don't need it any more.
    { name: "want", type: "relationship", relationTo: "wants", index: true }, { name: "missing", type: "select", options: choice(MISSING) },
    { name: "quantity", type: "number" }, { name: "buyer", type: "select", options: choice(BUYERS) }, { name: "place", type: "text" }, { name: "neededBy", type: "text" }, { name: "channel", type: "select", options: choice(CHANNELS) },
    { name: "told", type: "date" }, { name: "gone", type: "checkbox", defaultValue: false },
  ],
}
export const FROM = ["customer", "staff", "note"] as const
/** "sending" for long: the shop's server stopped in the middle, and nobody knows whether it went out. */
export const MAIL = ["waiting", "sending", "sent", "failed"] as const
export const RequestMessages: CollectionConfig = {
  slug: "request-messages", admin: { hidden: true }, access: closed, disableDuplicate: true, lockDocuments: false,
  indexes: [{ fields: ["shop", "same"], unique: true }],
  fields: [
    { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true },
    { name: "request", type: "relationship", relationTo: "requests", required: true, index: true },
    { name: "from", type: "select", required: true, options: choice(FROM) },
    { name: "words", type: "textarea", required: true },
    // As it was then: it stays readable after the person's own line under Staff is gone.
    { name: "who", type: "text" },
    { name: "mail", type: "select", index: true, options: choice(MAIL) },
    { name: "same", type: "text" },
  ],
}

/** Answers a shop gives often. Staff put one into the box, change it and send it. */
export const ReadyAnswers: CollectionConfig = {
  slug: "ready-answers",
  labels: { singular: "Ready-made answer", plural: "Ready-made answers" },
  admin: { useAsTitle: "name", defaultColumns: ["name", "words", "shop"], group: false, hideAPIURL: true, listSearchableFields: ["name", "words"], description: "Answers you give often. Choose one while you answer a customer, change what is needed, and send it. Nothing is sent by itself. For what every customer should know, write a part with questions on a page: the shop's help page shows it." },
  defaultSort: "name",
  disableDuplicate: true,
  access: {
    create: ({ req }) => isOwner(req.user) || shopsWith(req.user, "support.answer", true).length > 0,
    read: mine(false), update: mine(true), delete: mine(true),
  },
  hooks: { beforeChange: [({ req, data, originalDoc }) => {
    const shop = idOf(originalDoc?.shop) ?? idOf(data.shop)
    if (!shop) refuse("Choose a shop first", 400)
    if (req.user && !may(req.user, shop, "support.answer")) refuse("You may not answer customers in this shop.")
    return { ...data, shop }
  }] },
  fields: [
    { name: "name", label: "Name, for yourselves", type: "text", required: true, maxLength: 80, admin: { placeholder: "Where is my order" } },
    { name: "words", label: "The answer", type: "textarea", required: true, maxLength: MESSAGE, admin: { rows: 10, description: "In the language of the customers it is for. Promise only what holds for everybody." } },
    { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true, access: { update: () => false }, defaultValue: ({ user }) => { const all = shopsWith(user, "support.answer", true); return all.length === 1 ? all[0] : undefined },
      filterOptions: ({ user }) => !user || isOwner(user) || { id: { in: shopsWith(user, "support.answer", true) } }, admin: { position: "sidebar", allowCreate: false, allowEdit: false, appearance: "select" } },
  ],
}
function mine(now: boolean) { return ({ req }: { req: PayloadRequest }): boolean | Where => { if (isOwner(req.user)) return true; const ids = shopsWith(req.user, "support.answer", now); return ids.length ? { shop: { in: ids } } : false } }

const all = { overrideAccess: true, depth: 0 } as const
const now = () => new Date().toISOString()
const LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
const newRef = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("")

// ---- From the shop's server ----
export class NotTaken extends Error { constructor(readonly status: number, message: string) { super(message) } }
/** Many more than a shop's staff could answer: beyond it somebody is filling the list on purpose. */
const MOST_WAITING = 1000, MOST_MESSAGES = 100
/** Published shops that keep their messages here, by number. */
async function openShops(payload: Payload) {
  const { docs } = await payload.find({ ...all, collection: "shops", draft: false, where: { and: [{ _status: { equals: "published" } }, { "support.on": { equals: true } }, { "support.list": { equals: true } }] }, pagination: false })
  return new Map(docs.map((s) => [s.key, { id: s.id, wanted: Boolean(s.support?.wanted) }]))
}
type Found = Awaited<ReturnType<typeof byRef>>
const byRef = async (payload: Payload, shop: number, ref: unknown, req?: Partial<PayloadRequest>) => (typeof ref === "string" && REF.test(ref) ? (await payload.find({ ...all, collection: "requests", where: { and: [{ shop: { equals: shop } }, { ref: { equals: ref } }] }, limit: 1, req })).docs[0] : undefined)
export const messagesOf = async (payload: Payload, request: number, req?: Partial<PayloadRequest>) => (await payload.find({ ...all, collection: "request-messages", where: { request: { equals: request } }, sort: "id", pagination: false, req })).docs

async function talkOf(payload: Payload, r: NonNullable<Found>): Promise<Talk> {
  const list = await messagesOf(payload, r.id)
  return { ref: r.ref, kind: r.kind, topic: r.topic, state: r.state, stage: r.stage ?? null, order: r.order ?? null, product: r.productTitle ?? null, helped: r.helped ?? null, full: list.length >= MOST_MESSAGES, wanted: await wantedOf(payload, r),
    list: list.filter((m) => m.from !== "note").map((m) => ({ from: m.from === "staff" ? "shop" as const : "customer" as const, words: m.words, at: new Date(m.createdAt).toISOString() })) }
}
const had = async (payload: Payload, shop: number, same: string) => (await payload.find({ ...all, collection: "request-messages", where: { and: [{ shop: { equals: shop } }, { same: { equals: same } }] }, limit: 1 })).docs[0]

/** One thing the shop's server says about a request. A request of another shop is no request at all. */
export async function told(payload: Payload, ask: AskRequest): Promise<{ talk: Talk | null; yes?: boolean }> {
  const open = (await openShops(payload)).get(ask.shop), shop = open?.id
  if (shop === undefined || (ask.do === "new" && ask.wanted && !open?.wanted)) throw new NotTaken(404, "This shop keeps no such requests here")
  if (await elsewhere(payload)) return askBackend<{ talk: Talk | null; yes?: boolean }>("service/ask", ask).catch((error: unknown) => { throw error instanceof Away && error.words ? new NotTaken(error.status, error.words) : error })
  if (ask.do === "take" || ask.do === "mailed") return { talk: null, yes: await mailed(payload, shop, ask.message, ask.do === "take" ? "sending" : ask.sent ? "sent" : "failed", ask.by ?? null) }
  if (ask.do === "new") return begin(payload, shop, ask)
  if (ask.do === "back") { await tellBack(payload, shop, ask); return { talk: null, yes: true } }
  const r = await byRef(payload, shop, ask.ref)
  if (!r) return { talk: null }
  if (ask.do === "leave") await leave(payload, shop, r.id)
  if (ask.do === "rate") await payload.update({ ...all, collection: "requests", id: r.id, data: { helped: ask.helped } })
  if (ask.do === "write" && !(await had(payload, shop, ask.same))) {
    if ((await messagesOf(payload, r.id)).length >= MOST_MESSAGES) throw new NotTaken(429, "This conversation is full")
    // In line with staff who answer at this moment (requestEndpoints).
    await atOnce(payload, async (req) => {
      const r = (await byRef(payload, shop, ask.ref, req))!
      await payload.create({ ...all, collection: "request-messages", data: { shop, request: r.id, from: "customer", words: ask.words, same: ask.same }, req })
      // Whoever waits already keeps their place. What was closed opens again.
      await payload.update({ ...all, collection: "requests", id: r.id, data: { state: "waiting", waits: r.waits ?? now(), closedAt: null, ...(r.state === "closed" ? { helped: null } : {}) }, req })
    }, undefined, `request|${shop}|${ask.ref}`)
  }
  return { talk: await talkOf(payload, (await byRef(payload, shop, ask.ref))!) }
}
/** `into`: staff say which wish of others it is. `yes`: nobody had this wish before. */
export async function begin(payload: Payload, shop: number, ask: NewRequest, { channel = "web", into, req }: { channel?: Channel; into?: number; req?: PayloadRequest } = {}): Promise<{ talk: Talk; yes: boolean }> {
  const before = async () => { const m = await had(payload, shop, ask.same); return m && talkOf(payload, await payload.findByID({ ...all, collection: "requests", id: idOf(m.request) as number })) }
  const known = await before()
  if (known) return { talk: known, yes: false }
  let first = false
  if ((await payload.count({ collection: "requests", overrideAccess: true, where: { and: [{ shop: { equals: shop } }, { state: { equals: "waiting" } }] } })).totalDocs >= MOST_WAITING) throw new NotTaken(429, "Too many requests are waiting in this shop")
  try {
    const made = await atOnce(payload, async (req) => {
      const { yes, ...wish } = ask.wanted ? await attach(payload, req, shop, ask.wanted, channel, into) : { yes: false }
      first = yes
      const r = await payload.create({ ...all, collection: "requests", data: { shop, ref: newRef(), kind: ask.kind, topic: ask.topic, state: "waiting", stage: ask.kind === "return" ? "asked" : null, name: ask.name, email: ask.email?.toLowerCase(), phone: ask.phone, lang: ask.lang, country: ask.country, product: ask.product?.handle, productTitle: ask.product?.title, order: ask.order?.number, orderOwn: ask.order?.own ?? false, waits: now(), ...wish }, req })
      await payload.create({ ...all, collection: "request-messages", data: { shop, request: r.id, from: "customer", words: ask.words, same: ask.same }, req })
      return r
    }, req, ask.wanted && `wants|${shop}`)
    return { talk: await talkOf(payload, made), yes: first }
  } catch (error) {
    // The same message at the same moment, through another copy of the shop: that one is kept.
    const other = await before()
    if (other) return { talk: other, yes: false }
    throw error
  }
}

type Db = { execute: (query: unknown) => Promise<{ rows: unknown[] }> }
/**
 * In one step of the database, so that of two servers only one hears yes. The one that took it leaves its mark (`by`) in
 * `same`. When it asks again, because our answer never reached it, it hears yes again, and what it says later counts only for its own try. When that try did arrive, an answer that staff meanwhile asked to send again is not sent a second time.
 */
async function mailed(payload: Payload, shop: number, message: number, to: "sending" | "sent" | "failed", by: string | null) {
  const mine = to === "sending" ? sql`(mail = 'waiting' or (mail = 'sending' and same = ${by}::text))` : sql`((mail = 'sending' and (${by}::text is null or same = ${by}::text)) or (${to} = 'sent' and mail = 'waiting' and same = ${by}::text))`
  const { rows } = await (payload.db as unknown as { drizzle: Db }).drizzle.execute(sql`update request_messages set mail = ${to}, updated_at = now()${to === "sending" ? sql`, same = ${by}::text` : sql``} where id = ${message} and shop_id = ${shop} and ${mine} returning id`)
  return rows.length === 1
}
/** Answers that wait to go out by email, oldest first, of every shop that keeps its requests here. */
export async function mails(payload: Payload): Promise<{ mails: Mail[]; awaited: Sought[] }> {
  const shops = new Map([...(await openShops(payload))].map(([key, { id }]) => [id, key]))
  if (!shops.size) return { mails: [], awaited: [] }
  if (await elsewhere(payload)) return askBackend("service/mails", { shops: [...shops.values()] })
  const { docs } = await payload.find({ collection: "request-messages", overrideAccess: true, depth: 1, where: { and: [{ mail: { equals: "waiting" } }, { shop: { in: [...shops.keys()] } }] }, sort: "id", limit: 50 })
  return { mails: docs.flatMap((m) => { const r = m.request; return typeof r === "object" && r.email ? [{ message: m.id, shop: shops.get(idOf(m.shop) as number)!, ref: r.ref, to: r.email, name: r.name, lang: r.lang as Mail["lang"], country: r.country, words: m.words }] : [] }), awaited: await awaited(payload, shops) }
}

// ---- For staff ----
export const VIEWS = { waiting: "Waiting for us", mine: "Mine", returns: "Returns under way", answered: "Answered", closed: "Closed" } as const
export type View = keyof typeof VIEWS
const PAGE = 50
/** Refuses with the same words for a shop that doesn't exist, so nobody learns which numbers are taken. */
export function mustSee(user: unknown, shop: number) { if (!sees(user, shop, "support.answer")) refuse("You may not see what customers of this shop ask.") }
export async function deskShops(payload: Payload, user: unknown) {
  const ids = shopsWith(user, "support.answer")
  if (!isOwner(user) && !ids.length) return []
  return forStaff((await payload.find({ ...all, collection: "shops", where: isOwner(user) ? {} : { id: { in: ids } }, draft: false, pagination: false, select: { key: true, name: true, called: true, support: true, _status: true } })).docs)
}
/** Agreed, and not finished: the goods are on their way back, or here and not paid back, or the customer hasn't heard of the money. */
const UNDER_WAY: Where = { and: [{ kind: { equals: "return" } }, { stage: { in: ["agreed", "arrived", "refunded"] } }, { state: { not_equals: "closed" } }] }
/**
 * What this person can go on with after `after`: in the list's own order, round and round, and without
 * what a colleague has. In the list of returns it is one whose goods are here.
 */
export async function nextRequest(payload: Payload, user: { id?: unknown } | null, shop: number, after: string, view: View = "waiting") {
  mustSee(user, shop)
  if (await elsewhere(payload)) return (await askService<{ ref: string | null }>("requests/next", { shop: await keyOf(payload, shop), person: user!.id, after: after.slice(0, 100), view })).ref
  const mine: Where = { or: [{ assigned: { exists: false } }, { assigned: { equals: user?.id } }] }, look = async (fits: Where, sort: string[]) => (await payload.find({ ...all, collection: "requests", where: { and: [{ shop: { equals: shop } }, mine, fits] }, sort, limit: 500, select: { ref: true } })).docs.map((r) => r.ref)
  const back = view === "returns" ? await look({ and: [UNDER_WAY, { or: [{ stage: { in: ["arrived", "refunded"] } }, { state: { equals: "waiting" } }] }] }, ["-stage", "updatedAt"]) : [], list = back.some((r) => r !== after) ? back : await look({ state: { equals: "waiting" } }, ["-urgent", "waits"])
  const at = list.indexOf(after)
  return [...list.slice(at + 1), ...list.slice(0, Math.max(at, 0))].find((r) => r !== after) ?? null
}
/** How something the person just finished stands now, read again and not taken from the address. */
export const standsNow = async (payload: Payload, user: unknown, shop: number, ref?: string) => {
  mustSee(user, shop)
  if (await elsewhere(payload)) return ref && REF.test(ref) ? (await askService<{ now: { ref: string; state: State } | null }>("requests/stands", { shop: await keyOf(payload, shop), ref })).now : null
  const r = await byRef(payload, shop, ref)
  return r ? { ref: r.ref, state: r.state } : null
}
type InList = { ref: string; kind: (typeof KINDS)[number]; topic: (typeof TOPICS)[number]; state: State; stage: Stage | null; urgent: boolean; order: string | null; product: string | null; waits: string | null; at: string; who: string | null }
/** One page of a shop's requests: urgent ones first, then whoever has waited longest. No names here: those are on the request's own page. */
export async function listOf(payload: Payload, user: { id?: unknown } | null, shop: number, { view = "waiting", find, page = 1 }: { view?: View; find?: string; page?: number }): Promise<{ list: InList[]; more: boolean }> {
  mustSee(user, shop)
  if (await elsewhere(payload)) {
    const { list, more } = await askService<{ list: (Omit<InList, "who"> & { assigned: number | null })[]; more: boolean }>("requests", { shop: await keyOf(payload, shop), person: user!.id, view, find: find?.slice(0, 500), page }), ids = [...new Set(list.flatMap((r) => r.assigned ?? []))]
    const names = new Map((ids.length ? (await payload.find({ ...all, collection: "staff", where: { id: { in: ids } }, pagination: false, select: { name: true } })).docs : []).map((p) => [p.id, p.name]))
    return { list: list.map(({ assigned, ...r }) => ({ ...r, who: assigned === null ? null : names.get(assigned) ?? null })), more }
  }
  const own: Where = { shop: { equals: shop } }, wanted = find?.trim().replace(/^#/, "")
  const fits: Where = wanted ? { or: [{ ref: { equals: wanted.toUpperCase().replace(/[\s-]/g, "") } }, { order: { equals: wanted } }, { email: { equals: wanted.toLowerCase() } }, { phone: { equals: wanted } }] }
    : view === "mine" ? { and: [{ assigned: { equals: user?.id } }, { state: { not_equals: "closed" } }] } : view === "returns" ? UNDER_WAY : view === "answered" ? { and: [{ state: { equals: view } }, { or: [{ kind: { not_equals: "wanted" } }, { firstAnswer: { exists: true } }] }] } : { state: { equals: view } } // Whoever only waits for something to come back asked nothing: they stand under "Asked for".
  const { docs, hasNextPage } = await payload.find({ ...all, depth: 1, collection: "requests", where: { and: [own, fits] }, sort: wanted ? ["-updatedAt"] : view === "waiting" ? ["-urgent", "waits"] : view === "returns" ? ["-stage", "updatedAt"] : ["-updatedAt"], limit: PAGE, page })
  return { list: docs.map((r) => ({ ref: r.ref, kind: r.kind, topic: r.topic, state: r.state, stage: r.stage ?? null, urgent: Boolean(r.urgent), order: r.order ?? null, product: r.productTitle ?? null, waits: r.waits ?? null, at: r.createdAt, who: typeof r.assigned === "object" ? r.assigned?.name ?? null : null })), more: hasNextPage }
}
/** How the shop is doing: who waits now, and how the last 30 days went. `hours`: what the shop promises. */
export async function pulseOf(payload: Payload, user: unknown, shop: number, hours?: number | null): Promise<{ waiting: number; returns: number; late: number | null; answered: number; middle: number | null; yes: number; rated: number; /** Answers that did not reach the customer, or nobody knows, and nobody has written since. Left out by an older back end. */ lost?: string[] }> {
  mustSee(user, shop)
  if (await elsewhere(payload)) return askService("requests/pulse", { shop: await keyOf(payload, shop), hours: hours || null })
  const where = (w: Where): Where => ({ and: [{ shop: { equals: shop } }, w] }), many = async (w: Where) => (await payload.count({ collection: "requests", overrideAccess: true, where: where(w) })).totalDocs
  const { rows } = await (payload.db as unknown as { drizzle: Db }).drizzle.execute(sql`select count(*)::int as answered, (percentile_cont(0.5) within group (order by extract(epoch from first_answer - created_at)))::float8 as middle, (count(*) filter (where helped))::int as yes, (count(*) filter (where helped is not null))::int as rated
    from requests where shop_id = ${shop} and first_answer is not null and created_at > now() - interval '30 days'`), r = rows[0] as { answered: number; middle: number | null; yes: number; rated: number }
  const { rows: lost } = await (payload.db as unknown as { drizzle: Db }).drizzle.execute(sql`select distinct on (m.id) r.ref from request_messages m join requests r on r.id = m.request_id where m.shop_id = ${shop} and m.created_at > now() - interval '30 days'
    and (m.mail = 'failed' or (m.mail = 'sending' and m.updated_at < now() - interval '10 minutes')) and not exists (select 1 from request_messages l where l.request_id = m.request_id and l.id > m.id) order by m.id`)
  return { lost: (lost as { ref: string }[]).map((l) => l.ref), waiting: await many({ state: { equals: "waiting" } }), returns: await many(UNDER_WAY), late: hours ? await many({ waits: { less_than: new Date(Date.now() - hours * 3_600_000).toISOString() } }) : null, ...r }
}
/** The people who may answer in this shop, to give a request to. */
async function colleagues(payload: Payload, shop: number) {
  const made = await madeRoles(payload, [shop])
  return (await worksIn(payload, shop)).filter((p) => (p.shops ?? []).some((r) => works(r) && idOf(r.shop) === shop && roleIn(made, shop, r.role, r.custom)?.may.includes("support.answer"))).map((p) => ({ id: p.id, name: p.name }))
}
/** Somebody to give a request to. */
async function colleague(req: PayloadRequest, shop: number, id: unknown) {
  return (await colleagues(req.payload, shop)).find((p) => p.id === id) ?? (isOwner(req.user) && req.user!.id === id ? { id: req.user!.id, name: req.user!.name } : undefined) ?? refuse("This person doesn't answer customers in this shop.", 400)
}
const mustOwn = (user: unknown, shop: number) => { if (!owns(user, shop)) refuse("Only the shop's owner deletes what a customer wrote.") }
/** What is kept about one request, with its messages. */
async function keptOf(payload: Payload, shop: number, ref: string) {
  const r = await byRef(payload, shop, ref)
  if (!r) return null
  const others = await payload.count({ collection: "requests", overrideAccess: true, where: { and: [{ shop: { equals: shop } }, { id: { not_equals: r.id } }, { or: [...(r.email ? [{ email: { equals: r.email } }] : []), ...(r.phone ? [{ phone: { equals: r.phone } }] : [])] }] } })
  const wish = r.want ? await payload.findByID({ ...all, collection: "wants", id: idOf(r.want) as number, disableErrors: true }) : null
  return { ...r, wish: wish && { id: wish.id, step: wish.step }, assigned: idOf(r.assigned) as number | null | undefined, others: others.totalDocs,
    list: (await messagesOf(payload, r.id)).map((m) => ({ id: m.id, from: m.from, words: m.words, who: m.who ?? null, at: m.createdAt, mail: m.mail === "sending" && Date.now() - Date.parse(m.updatedAt) > 10 * 60_000 ? "unsure" as const : m.mail ?? null })) }
}
type Kept = NonNullable<Awaited<ReturnType<typeof keptOf>>>
/** Everything about one request. Called only for somebody who is about to see it, so it writes that down first. */
export async function requestOf(req: PayloadRequest, shop: number, ref: string) {
  mustSee(req.user, shop)
  const { payload } = req, r = await elsewhere(payload) ? !REF.test(ref) ? null : (await askService<{ request: Kept | null }>("requests/one", { shop: await keyOf(payload, shop), ref })).request : await keptOf(payload, shop, ref)
  if (!r) return null
  await note(req, { shop, what: "saw request", words: `Looked at request ${r.ref}` })
  const [staff, ready] = [await colleagues(payload, shop), (await payload.find({ ...all, collection: "ready-answers", where: { shop: { equals: shop } }, sort: "name", limit: 200 })).docs]
  return { ...r, assigned: r.assigned ?? undefined, staff, ready: ready.map((a) => ({ id: a.id, name: a.name, words: a.words })), may: may(req.user, shop, "support.answer"), remove: owns(req.user, shop) }
}
export type Request = NonNullable<Awaited<ReturnType<typeof requestOf>>>

const wordsIn = (x: unknown) => { const w = typeof x === "string" ? x.replace(/\r\n?/g, "\n").trim() : ""; if (!w) refuse("Write something first.", 400); if (w.length > MESSAGE) refuse(`Keep it under ${MESSAGE} letters.`, 400); return w }
const STAGE_WORDS: Record<Stage, string> = { asked: "asked", agreed: "agreed", refused: "refused", arrived: "arrived", refunded: "paid back" }
/** What staff do with a request. Each writes a line in the history, which never names the customer. */
const DO: Record<string, (x: { req: PayloadRequest; shop: number; r: NonNullable<Found>; body: Record<string, unknown>; set: (data: object) => Promise<unknown>; say: (from: "staff" | "note", words: string, mail?: "waiting") => Promise<unknown>; line: (words: string) => Promise<void> }) => Promise<void>> = {
  answer: async ({ req, r, body, set, say, line }) => {
    // What the customer wrote while this person was typing must not count as answered.
    if (body.seen !== (await messagesOf(req.payload, r.id, req)).at(-1)?.id) refuse("Something new came in while you were writing. It shows on this page now. Read it, and then send your answer.", 409)
    await say("staff", wordsIn(body.words), r.email ? "waiting" : undefined)
    await set({ state: body.close === true ? "closed" : "answered", waits: null, firstAnswer: r.firstAnswer ?? now(), closedAt: body.close === true ? now() : null, assigned: r.assigned ?? req.user!.id })
    await line(`Answered request ${r.ref}${body.close === true ? " and closed it" : ""}`)
  },
  note: async ({ body, r, say, line }) => { await say("note", wordsIn(body.words)); await line(`Wrote a note at request ${r.ref}`) },
  close: async ({ r, set, line }) => { await set({ state: "closed", waits: null, closedAt: now() }); await line(`Closed request ${r.ref}`) },
  open: async ({ r, set, line }) => { await set({ state: "waiting", waits: now(), closedAt: null }); await line(`Opened request ${r.ref} again`) },
  urgent: async ({ r, body, set, line }) => { await set({ urgent: body.on === true }); await line(`${body.on === true ? "Marked" : "No longer marks"} request ${r.ref} as urgent`) },
  give: async ({ req, shop, r, body, set, line }) => {
    if (body.to === null) { await set({ assigned: null }); return line(`Nobody has request ${r.ref} now`) }
    const to = await colleague(req, shop, body.to)
    await set({ assigned: to.id }); await line(`Gave request ${r.ref} to ${to.name}`)
  },
  stage: async ({ r, body, set, line }) => {
    const to = STAGES.find((s) => s === body.to)
    if (r.kind !== "return" || !to) refuse("Choose how far this return is.", 400)
    // The first yes counts, for as long as it isn't taken back.
    const by = to === "agreed" ? WAYS_BACK.find((b) => b === body.by) : undefined
    await set({ stage: to, ...(to === "agreed" ? { agreedAt: r.agreedAt ?? now(), ...(by ? { wayBack: by } : {}) } : to === "asked" || to === "refused" ? { agreedAt: null, wayBack: null } : {}),
      // Now the customer has to hear it, so it waits for us until somebody has written to them.
      ...(["agreed", "refused", "refunded"].includes(to) && to !== r.stage ? { state: "waiting", waits: r.waits ?? now(), closedAt: null } : {}) }); await line(`Set the return of request ${r.ref} to “${STAGE_WORDS[to]}”`)
  },
  back: async ({ r, body, set, line }) => {
    const by = WAYS_BACK.find((b) => b === body.by)
    if (r.kind !== "return" || !r.agreedAt || !by) refuse("First agree to the return, then choose how the goods come back.", 400)
    await set({ wayBack: by }); await line(`The goods of request ${r.ref} are ${by === "brought" ? "brought by the customer" : "collected by us"}`)
  },
  again: async ({ req, r, body, line }) => {
    // Only what surely, or perhaps, did not go out. Pressed twice, it is one email.
    const m = (await messagesOf(req.payload, r.id, req)).find((x) => x.id === body.message)
    if (!m || !r.email || !(m.mail === "failed" || (m.mail === "sending" && Date.now() - Date.parse(m.updatedAt) > 10 * 60_000))) refuse("This answer is not waiting to be sent again.", 409)
    await req.payload.update({ ...all, collection: "request-messages", id: m.id, data: { mail: "waiting" }, req }); await line(`Sent an answer of request ${r.ref} again`)
  },
  remove: async ({ req, shop, r, line }) => {
    mustOwn(req.user, shop)
    await req.payload.delete({ ...all, collection: "request-messages", where: { request: { equals: r.id } }, req })
    await req.payload.delete({ ...all, collection: "requests", id: r.id, req }); await line(`Deleted request ${r.ref} with all its messages`)
  },
}

/** Over the web: /api/shops/<number>/requests… */
const PRIVATE = { "cache-control": "private, no-store" }, shopIn = (req: PayloadRequest) => { const id = Number(req.routeParams?.id); return Number.isSafeInteger(id) ? id : -1 }
export const requestEndpoints: Endpoint[] = [
  { path: "/:id/requests", method: "get", handler: async (req) => {
    if (!req.user) return new Response(null, { status: 401 })
    const view = req.searchParams.get("view") ?? "waiting"
    return Response.json(await listOf(req.payload, req.user, shopIn(req), { view: Object.hasOwn(VIEWS, view) ? (view as View) : "waiting", find: req.searchParams.get("find") ?? undefined }), { headers: PRIVATE })
  } },
  { path: "/:id/requests/:ref", method: "get", handler: async (req) => {
    if (!req.user) return new Response(null, { status: 401 })
    const r = await requestOf(req, shopIn(req), String(req.routeParams?.ref))
    return r ? Response.json(r, { headers: PRIVATE }) : refuse("There is no such request in this shop.", 404)
  } },
  { path: "/:id/requests/:ref", method: "post", handler: async (req) => {
    if (!req.user) return new Response(null, { status: 401 })
    const shop = shopIn(req), body = await sent(req), act = typeof body.do === "string" && Object.hasOwn(DO, body.do) ? DO[body.do]! : refuse("Nothing we can do came with this", 400)
    if (!may(req.user, shop, "support.answer")) refuse("You may not answer customers in this shop.")
    if (await elsewhere(req.payload)) {
      if (!REF.test(String(req.routeParams?.ref))) refuse("There is no such request in this shop.", 404)
      if (body.do === "remove") mustOwn(req.user, shop)
      if (body.do === "give" && body.to !== null) body.to = await colleague(req, shop, body.to)
      return Response.json(await changeThere(req, shop, "requests/act", { ref: String(req.routeParams?.ref), body }), { headers: PRIVATE })
    }
    await atOnce(req.payload, async (tx) => {
      // One after the other for one request, so that two people can't both take the last word.
      const r = await byRef(req.payload, shop, req.routeParams?.ref, tx)
      if (!r) refuse("There is no such request in this shop.", 404)
      await act({ req, shop, r, body, set: (data) => req.payload.update({ ...all, collection: "requests", id: r.id, data, req }),
        say: (from, words, mail) => req.payload.create({ ...all, collection: "request-messages", data: { shop, request: r.id, from, words, who: req.user!.name, ...(mail ? { mail } : {}) }, req }), line: (words) => note(req, { shop, what: "request", words }) })
    }, req, `request|${shop}|${String(req.routeParams?.ref)}`)
    return Response.json({ done: true }, { headers: PRIVATE })
  } },
]

/** For the shop's own copy of its data: the whole conversations, oldest first. */
export async function conversations(payload: Payload, shop: number): Promise<object[]> {
  if (await elsewhere(payload)) return askService("requests/all", { shop: await keyOf(payload, shop) })
  const mine = { ...all, where: { shop: { equals: shop } }, sort: "id", pagination: false } as const, [list, said] = [(await payload.find({ ...mine, collection: "requests" })).docs, Map.groupBy((await payload.find({ ...mine, collection: "request-messages" })).docs, (m) => idOf(m.request))]
  return list.map((r) => ({ number: r.ref, kind: r.kind, about: r.topic, state: r.state, return: r.stage ?? null, agreed: r.agreedAt ?? null, goodsComeBack: r.wayBack ?? null, name: r.name, email: r.email ?? null, phone: r.phone ?? null, language: r.lang, country: r.country, product: r.productTitle ?? null, order: r.order ?? null, wanted: r.kind === "wanted" ? { missing: r.missing, pieces: r.quantity, for: r.buyer, place: r.place ?? null, neededBy: r.neededBy ?? null, asked: r.channel, told: r.told ?? null, noLongerNeeded: Boolean(r.gone) } : null, sent: r.createdAt, firstAnswer: r.firstAnswer ?? null, closed: r.closedAt ?? null, helped: r.helped ?? null,
    messages: (said.get(r.id) ?? []).map((m) => ({ from: m.from, who: m.who ?? null, at: m.createdAt, words: m.words })) }))
}
