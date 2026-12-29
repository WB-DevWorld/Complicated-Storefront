import { sql } from "@payloadcms/db-postgres"
import type { CollectionConfig, Endpoint, Payload, PayloadRequest } from "payload"
import { type AskRequest, type Sought, CHANNELS, type Channel, isOutside, MESSAGE, MISSING, newSchema, SHORT, OPEN_STEPS, type Step, STEPS, type Talk, type Wanted } from "@/settings/support"
import { idOf, may, nobody, refuse, sees, shopsWith, isOwner } from "./access"
import { note } from "./history"
import { STEP_WORDS } from "./components/request-words"
import { cell } from "./orders"
import { begin, messagesOf, NotTaken } from "./requests"
import { shopCountries } from "./publish"
import { askService, changeThere, elsewhere, keyOf } from "./service"
import { atOnce, inLine, sent } from "./together"
import { linesOf } from "./want-lines"

/**
 * What customers ask for that a shop doesn't have. Each request stands in the list of customers' requests
 * (requests.ts). This groups those that want the same thing, so that however many people ask, through
 * whichever door, it is bought once. Nothing here buys anything: ERPNext does, and staff note the number
 * of its Material Request. When Medusa has it again, the shop's server says so and each customer hears once.
 * With BACKEND_PARTS=service the back end keeps all this (service.ts). No names here. How it works: docs/architecture/ASKED-FOR.md.
 */
const closed = { create: nobody, read: nobody, update: nobody, delete: nobody }
const choice = (list: readonly string[]) => list.map((value) => ({ value, label: value }))
export const Wants: CollectionConfig = {
  slug: "wants", admin: { hidden: true }, access: closed, disableDuplicate: true, lockDocuments: false,
  indexes: [{ fields: ["shop", "key"], unique: true }],
  fields: [
    { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true },
    /** Medusa's number of the sold-out kind, while this is still open: the next customer joins it by that. Empty once it is over. */
    { name: "key", type: "text" },
    { name: "title", type: "text", required: true }, { name: "missing", type: "select", required: true, options: choice(MISSING) },
    { name: "handle", type: "text" }, { name: "product", type: "text" }, { name: "variant", type: "text" },
    /** ERPNext's number of the goods. For something new, staff write it down once ERPNext has it. */
    { name: "code", type: "text" },
    /** Medusa's own code of the sold-out kind. ERPNext finds the goods by it, as it does for an order. */
    { name: "sku", type: "text" },
    /** An outside business sells it. It never goes to ERPNext (want-lines.ts). */
    { name: "outside", type: "checkbox" },
    { name: "step", type: "select", required: true, index: true, options: choice(STEPS), defaultValue: "asked" }, { name: "expected", type: "text" },
    /** The number of ERPNext's Material Request. */
    { name: "material", type: "text" },
  ],
}

const all = { overrideAccess: true, depth: 0 } as const
const now = () => new Date().toISOString()
type Tx = Partial<PayloadRequest>
const OPEN: readonly Step[] = OPEN_STEPS
const line = (shop: number) => `wants|${shop}`
/** Many more than a shop's staff could look at: beyond it somebody is filling the list on purpose. */
const MOST_OPEN = 5000

// ---- From the shop's server ----
/** Finds what a new request belongs to, or begins it, and gives what the request itself keeps. In line with everything else about this shop's wishes. */
export async function attach(payload: Payload, req: Tx, shop: number, x: Wanted, channel: Channel, into?: number) {
  const { docs: [had] } = into ? await payload.find({ ...all, collection: "wants", where: { and: [{ shop: { equals: shop } }, { id: { equals: into } }] }, limit: 1, req })
    : x.variant ? await payload.find({ ...all, collection: "wants", where: { and: [{ shop: { equals: shop } }, { key: { equals: x.variant } }] }, limit: 1, req }) : { docs: [] }
  if (into && !had) refuse("This shop has no such wish.", 404)
  if (!had && (await payload.count({ collection: "wants", overrideAccess: true, where: { and: [{ shop: { equals: shop } }, { step: { in: OPEN } }] }, req })).totalDocs >= MOST_OPEN) throw new NotTaken(429, "Too many wishes are open in this shop")
  const want = had ?? await payload.create({ ...all, collection: "wants", data: { shop, key: x.variant ?? null, title: x.title, missing: x.missing, handle: x.handle, product: x.product, variant: x.variant, code: x.code, sku: x.sku, outside: x.outside, step: "asked" }, req })
  // Asked for before the shop said whose it is.
  if (had && !into && x.outside && !had.outside) await payload.update({ ...all, collection: "wants", id: had.id, data: { outside: true }, req })
  return { yes: !had, want: want.id, missing: x.missing, quantity: x.quantity, buyer: x.buyer, place: x.place, neededBy: x.by, channel, ...(x.quiet ? { state: "answered" as const, waits: null } : {}) }
}
type Row = { kind: string; want?: unknown; missing?: string | null; quantity?: number | null; gone?: boolean | null }
/** What the customer may see of it. */
export async function wantedOf(payload: Payload, r: Row): Promise<Talk["wanted"]> {
  const id = r.kind === "wanted" ? idOf(r.want) : undefined, w = id === undefined ? null : await payload.findByID({ ...all, collection: "wants", id, disableErrors: true })
  return w ? { missing: r.missing as Wanted["missing"], quantity: r.quantity ?? 1, step: w.step, expected: w.expected ?? null, left: Boolean(r.gone) } : null
}
export const leave = (payload: Payload, shop: number, id: number) => atOnce(payload, async (req) => {
  const r = await payload.findByID({ ...all, collection: "requests", id, req })
  if (r.kind === "wanted" && !r.gone) await payload.update({ ...all, collection: "requests", id, data: { gone: true, state: "closed", waits: null, closedAt: now() }, req })
}, undefined, line(shop))

type Db = { execute: (query: unknown) => Promise<{ rows: unknown[] }> }
const db = (payload: Payload) => (payload.db as unknown as { drizzle: Db }).drizzle
/** For how long somebody hears that something is back. After a year nobody remembers that they asked. */
const YEAR = "1 year"
/** What customers still wait for, in the shops that keep a list. Once for each country, because a product can be back in one and not in the other. */
export async function awaited(payload: Payload, shops: Map<number | string, string>): Promise<Sought[]> {
  const { rows } = await db(payload).execute(sql`select distinct w.id as want, w.shop_id as shop, w.missing, r.country, w.product, w.variant, w.code from requests r join wants w on w.id = r.want_id
    where r.told is null and r.gone is not true and w.step <> 'declined' and (w.variant is not null or w.code is not null) and r.created_at > now() - ${YEAR}::interval order by w.id limit 2000`)
  return (rows as (Omit<Sought, "shop"> & { shop: number })[]).flatMap((r) => { const shop = shops.get(r.shop); return shop ? [{ ...r, want: Number(r.want), shop }] : [] })
}
/** The same person, whichever way the number was typed. */
const personOf = (r: { email?: string | null; phone?: string | null }) => r.email ?? (r.phone ?? "").replace(/\D/g, "")
/** Tells everybody of one country who waits, once. Whoever asked twice gets one email, and staff call those who gave only a number. */
export const tellBack = (payload: Payload, shop: number, ask: Extract<AskRequest, { do: "back" }>) => atOnce(payload, async (req) => {
  const { docs: [want] } = await payload.find({ ...all, collection: "wants", where: { and: [{ shop: { equals: shop } }, { id: { equals: ask.want } }] }, limit: 1, req })
  if (!want || want.step === "declined") return
  const { docs } = await payload.find({ ...all, collection: "requests", where: { and: [{ want: { equals: want.id } }, { told: { exists: false } }, { gone: { not_equals: true } }] }, sort: "id", pagination: false, req })
  const here = docs.filter((r) => r.country === ask.country), told = new Set<string>()
  for (const r of here) {
    const again = told.has(personOf(r)); told.add(personOf(r))
    await inLine(payload, req, `request|${shop}|${r.ref}`)
    const { state } = await payload.findByID({ ...all, collection: "requests", id: r.id, req })
    if (!again) await payload.create({ ...all, collection: "request-messages", data: { shop, request: r.id, from: "staff", who: "Sent by itself", words: r.lang === "fr" ? ask.words.fr : ask.words.en, ...(r.email ? { mail: "waiting" as const } : {}) }, req })
    // Somebody who only gave a number hears nothing by themselves. A question that waits still waits.
    const call = !r.email && !again
    if (call) await payload.create({ ...all, collection: "request-messages", data: { shop, request: r.id, from: "note", who: "The dashboard", words: "It is back. This customer gave no email address: call or write to them." }, req })
    await payload.update({ ...all, collection: "requests", id: r.id, data: { told: now(), ...(call ? { state: "waiting", waits: r.waits ?? now() } : state === "waiting" ? {} : { state: "answered" }) }, req })
  }
  if (here.length && here.length === docs.length) await payload.update({ ...all, collection: "wants", id: want.id, data: { step: "here", key: null }, req })
}, undefined, line(shop))

// ---- For staff ----
export const SEEING = ["wants.manage", "support.answer"] as const
export function mustSeeWants(user: unknown, shop: number) { if (!sees(user, shop, SEEING)) refuse("You may not see what customers of this shop ask for.") }
export const WANT_VIEWS = { open: "Open", decide: "To decide", tell: "Customers to tell", over: "Finished" } as const
export type WantView = keyof typeof WANT_VIEWS
export const wantView = (x?: string | null): WantView => (x && Object.hasOwn(WANT_VIEWS, x) ? x as WantView : "open")
const PAGE = 50
export type Line = { id: number; title: string; missing: Wanted["missing"]; step: Step; code: string | null; /** Another business sells it, so ERPNext never hears of it. */ outside: boolean; material: string | null; expected: string | null; people: number; pieces: number; /** Who still has to hear, and who can only be called. */ untold: number; toCall: number; known: boolean; needed: string | null; since: string; buyers: Wanted["buyer"][]; /** Medusa's numbers of what is sold out. */ product: string | null; variant: string | null }
/** We can't get it, and somebody who asked hasn't heard. */
const UNTOLD = sql`w.step = 'declined' and exists (select 1 from requests u where u.want_id = w.id and u.told is null and u.gone is not true)`
/** The next wish to decide about, or to tell customers about, after this one: in the list's own order, round and round. */
export async function nextWant(payload: Payload, user: unknown, shop: number, after: number, view: WantView) {
  mustSeeWants(user, shop)
  if (await elsewhere(payload)) return (await askService<{ id: number | null }>("wants/next", { shop: await keyOf(payload, shop), after, view })).id
  const list = (await wantsOf(payload, user, shop, { view: view === "tell" ? "tell" : "decide", most: 200 })).list.map((w) => w.id), at = list.indexOf(after)
  return [...list.slice(at + 1), ...list.slice(0, Math.max(at, 0))].find((id) => id !== after) ?? null
}
/** How a wish the person just worked on stands now, read again and not taken from the address. */
export async function wishNow(payload: Payload, user: unknown, shop: number, id: number) {
  mustSeeWants(user, shop)
  if (await elsewhere(payload)) return (await askService<{ now: { id: number; title: string; step: Step } | null }>("wants/stands", { shop: await keyOf(payload, shop), id })).now
  const w = await oneOf(payload, shop, id)
  return w ? { id: w.id, title: w.title, step: w.step } : null
}
/** Most asked for first. One person who asked twice counts once, with the larger number. */
export async function wantsOf(payload: Payload, user: unknown, shop: number, { view = "open", find, page = 1, most = PAGE }: { view?: WantView; find?: string; page?: number; most?: number } = {}): Promise<{ list: Line[]; more: boolean }> {
  mustSeeWants(user, shop)
  if (await elsewhere(payload)) return askService("wants", { shop: await keyOf(payload, shop), view, find: find?.slice(0, 500), page, most })
  const like = find?.trim() ? `%${find.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null
  const { rows } = await db(payload).execute(sql`with one as (select want_id, coalesce(email, regexp_replace(phone, '\\D', '', 'g')) as who, max(quantity) as pieces, min(needed_by) as needed, min(created_at) as since from requests where shop_id = ${shop} and want_id is not null and gone is not true group by 1, 2),
      sums as (select want_id, count(*)::int as people, sum(pieces)::int as pieces, min(needed) as needed, min(since) as since from one group by 1),
      kinds as (select want_id, array_agg(distinct buyer::text) as buyers from requests where shop_id = ${shop} and want_id is not null and gone is not true group by 1)
    select w.id, w.title, w.missing, w.step, w.code, (w.outside is true or coalesce(w.sku, '') ~ '^ver_[0-9a-f-]{36}$') as outside, w.material, w.expected, s.people, s.pieces, s.needed, s.since, k.buyers, w.product, w.variant, (w.variant is not null or w.code is not null) as known,
      (select count(*)::int from requests u where u.want_id = w.id and u.told is null and u.gone is not true) as untold,
      (select count(*)::int from requests u where u.want_id = w.id and u.told is not null and u.gone is not true and u.state = 'waiting' and u.email is null) as "toCall" from wants w join sums s on s.want_id = w.id join kinds k on k.want_id = w.id
    where w.shop_id = ${shop} and ${view === "decide" ? sql`w.step = 'asked'` : view === "tell" ? UNTOLD : sql`(w.step in ('here', 'declined')) = ${view === "over"}`} and (${like}::text is null or w.title ilike ${like} or w.code ilike ${like} or w.material ilike ${like})
    order by s.people desc, s.pieces desc, w.id limit ${most + 1} offset ${(page - 1) * most}`)
  return { list: (rows.slice(0, most) as Line[]).map((r) => ({ ...r, id: Number(r.id), since: new Date(r.since).toISOString() })), more: rows.length > most }
}
const oneOf = async (payload: Payload, shop: number, id: unknown, req?: Tx) => (Number.isSafeInteger(id) ? (await payload.find({ ...all, collection: "wants", where: { and: [{ shop: { equals: shop } }, { id: { equals: id } }] }, limit: 1, req })).docs[0] : undefined)
const requestsOf = async (payload: Payload, want: number, req?: Tx) => (await payload.find({ ...all, collection: "requests", where: { want: { equals: want } }, sort: "id", pagination: false, req })).docs

/** One wish with the requests that belong to it, without a name or a contact. */
export async function wantOf(payload: Payload, user: unknown, shop: number, id: number) {
  mustSeeWants(user, shop)
  const want = await elsewhere(payload) ? (await askService<{ want: Kept | null }>("wants/one", { shop: await keyOf(payload, shop), id })).want : await keptOf(payload, user, shop, id)
  return want && { ...want, may: may(user, shop, "wants.manage"), answers: may(user, shop, "support.answer") }
}
type Kept = NonNullable<Given<ReturnType<typeof keptOf>>>
async function keptOf(payload: Payload, user: unknown, shop: number, id: number) {
  const want = await oneOf(payload, shop, id)
  if (!want) return null
  const list = await requestsOf(payload, want.id), most = new Map<string, number>()
  for (const r of list) if (!r.gone) most.set(personOf(r), Math.max(most.get(personOf(r)) ?? 0, r.quantity ?? 1))
  // The newest message this page counts on: telling everybody must not answer something that came in later.
  const { rows: [last] } = await db(payload).execute(sql`select coalesce(max(m.id), 0)::int as id from request_messages m join requests r on r.id = m.request_id where r.want_id = ${want.id}`)
  return { ...want, outside: isOutside(want), people: most.size, pieces: [...most.values()].reduce((a, b) => a + b, 0), seen: (last as { id: number }).id,
    others: (await wantsOf(payload, user, shop, { most: 200 })).list.filter((x) => x.id !== want.id).map(({ id, title }) => ({ id, title })),
    lines: (await linesOf(payload, { want: want.id })).map(({ line: l }) => ({ ref: l.ref, quantity: l.quantity, customers: l.customers, status: l.status, material: l.material, due: l.due, problem: l.problem })),
    list: list.map((r) => ({ ref: r.ref, quantity: r.quantity ?? 1, buyer: r.buyer!, place: r.place ?? null, by: r.neededBy ?? null, channel: r.channel!, country: r.country, at: r.createdAt, state: r.state, told: Boolean(r.told), gone: Boolean(r.gone), email: Boolean(r.email) })) }
}
type Given<T> = T extends Promise<infer X> ? X : T
export type Want = NonNullable<Given<ReturnType<typeof wantOf>>>

const short = (x: unknown, most = SHORT) => { const s = typeof x === "string" ? x.replace(/[\s\p{Cc}]+/gu, " ").trim() : ""; if (s.length > most) refuse(`Keep it under ${most} letters.`, 400); return s || null }
const day = (x: unknown) => { const s = short(x); if (s && (!/^\d{4}-\d\d-\d\d$/.test(s) || Number.isNaN(Date.parse(s)) || new Date(s).toISOString().slice(0, 10) !== s)) refuse("Write the day as year, month and day, such as 2027-01-31.", 400); return s }

type Doing = { req: PayloadRequest; shop: number; want: NonNullable<Given<ReturnType<typeof oneOf>>>; body: Record<string, unknown>; line: (words: string) => Promise<void> }
const DO: Record<string, { need: "wants.manage" | "support.answer"; run: (x: Doing) => Promise<void> }> = {
  /** How far buying it is, and ERPNext's numbers for it. */
  set: { need: "wants.manage", run: async ({ req, shop, want, body, line }) => {
    const step = STEPS.find((s) => s === body.step) ?? refuse("Choose how far it is.", 400), title = short(body.title, 300) ?? want.title
    // What didn't come along stays as it is. An empty box empties it.
    const code = "code" in body ? short(body.code) : want.code ?? null, material = "material" in body ? short(body.material) : want.material ?? null, expected = "expected" in body ? day(body.expected) : want.expected ?? null
    let key: string | null = null
    // Open again: the next customer joins it, unless a newer one has taken that place.
    if (OPEN.includes(step) && want.variant) key = (await req.payload.find({ ...all, collection: "wants", where: { and: [{ shop: { equals: shop } }, { key: { equals: want.variant } }, { id: { not_equals: want.id } }] }, limit: 1, req })).docs[0] ? null : want.variant
    await req.payload.update({ ...all, collection: "wants", id: want.id, data: { step, title, code, material, expected, key }, req })
    const said = [step !== want.step && `“${STEP_WORDS[step]}”`, material !== (want.material ?? null) && (material ? `Material Request ${material}` : "no Material Request"), expected !== (want.expected ?? null) && (expected ? `expected ${expected}` : "no expected day"), code !== (want.code ?? null) && (code ? `item ${code}` : "no item number"), title !== want.title && "a new name"].filter(Boolean)
    if (said.length) await line(`Asked for: “${title}” now has ${said.join(", ")}`)
  } },
  /** The same words to everybody who asked and still waits. */
  tell: { need: "support.answer", run: async ({ req, shop, want, body, line }) => {
    const words = typeof body.words === "string" ? body.words.replace(/\r\n?/g, "\n").trim() : "", { payload } = req
    if (!words) refuse("Write something first.", 400)
    if (words.length > MESSAGE) refuse(`Keep it under ${MESSAGE} letters.`, 400)
    if (!Number.isSafeInteger(body.seen)) refuse("Load the page again first.", 400)
    const over = want.step === "here" || want.step === "declined", list = (await requestsOf(payload, want.id, req)).filter((r) => !r.gone && !r.told), reached = new Set<string>()
    if (!list.length) refuse("Nobody waits for this any more.", 409)
    for (const r of list) {
      await inLine(payload, req, `request|${shop}|${r.ref}`)
      const again = reached.has(personOf(r)), newer = (await messagesOf(payload, r.id, req)).some((m) => m.from === "customer" && m.id > (body.seen as number)); reached.add(personOf(r))
      if (!again) await payload.create({ ...all, collection: "request-messages", data: { shop, request: r.id, from: "staff", who: req.user!.name, words, ...(r.email ? { mail: "waiting" as const } : {}) }, req })
      await payload.update({ ...all, collection: "requests", id: r.id, data: { ...(newer ? {} : { state: "answered", waits: null, firstAnswer: r.firstAnswer ?? now() }), ...(over ? { told: now() } : {}) }, req })
    }
    await line(`Wrote to everybody who asked for “${want.title}” (${reached.size})`)
  } },
  /** Two customers called the same thing by different names. */
  join: { need: "wants.manage", run: async ({ req, shop, want, body, line }) => {
    const { payload } = req, into = body.into === want.id ? undefined : await oneOf(payload, shop, body.into, req)
    if (!into) refuse("Choose what it is the same as.", 400)
    if (want.variant && into.variant && want.variant !== into.variant) refuse("These are two different products in the shop, so each is bought by itself.", 409)
    if (!OPEN.includes(into.step)) refuse("That one is finished already. Open it again first.", 409)
    // Goods of two businesses are bought by two businesses. Words of a customer can mean either.
    if (isOutside(want) !== isOutside(into) && want.handle && into.handle) refuse("One of these is sold by another business, so each is bought by itself.", 409)
    for (const r of await requestsOf(payload, want.id, req)) await payload.update({ ...all, collection: "requests", id: r.id, data: { want: into.id }, req })
    // What ERPNext has of both. The next round makes one line of it there.
    const { docs: sent } = await payload.update({ ...all, collection: "want-lines", where: { want: { equals: want.id } }, data: { want: into.id }, req })
    await payload.delete({ ...all, collection: "wants", id: want.id, req })
    const from = !into.variant && want.variant ? { sku: want.sku, variant: want.variant, product: want.product, handle: want.handle, key: want.key ?? want.variant } : {}
    // One of them may stand in an order to a supplier already, and nobody must lose sight of it.
    if (!sent.length && into.material && want.material && into.material !== want.material) refuse(`Both have a Material Request, ${into.material} and ${want.material}. Settle that in ERPNext first.`, 409)
    await payload.update({ ...all, collection: "wants", id: into.id, data: { ...from, outside: isOutside(into) || isOutside(want), code: into.code ?? want.code, material: into.material ?? want.material, expected: into.expected ?? want.expected }, req })
    await line(`Asked for: “${want.title}” is the same as “${into.title}”`)
  } },
  /** One request that got in by mistake becomes a wish of its own. */
  split: { need: "wants.manage", run: async ({ req, shop, want, body, line }) => {
    const { payload } = req, list = await requestsOf(payload, want.id, req), r = list.find((x) => x.ref === body.ref)
    if (!r || list.length < 2) refuse("There is nothing to take out.", 400)
    const own = await payload.create({ ...all, collection: "wants", data: { shop, title: short(body.title, 300) ?? r.productTitle ?? want.title, missing: r.missing!, handle: r.product, step: "asked", outside: Boolean(r.product) && isOutside(want),
      // Whoever waits for the same sold-out product still hears when it is back.
      ...(r.missing === "back" && r.product && r.product === want.handle ? { product: want.product, variant: want.variant, code: want.code, sku: want.sku } : {}) }, req })
    await payload.update({ ...all, collection: "requests", id: r.id, data: { want: own.id }, req }); await line(`Asked for: took request ${r.ref} out of “${want.title}”`)
  } },
}

/** What staff heard in the store, on the phone or in a chat. The same list, so that it is counted and bought together. */
async function writeDown(req: PayloadRequest, shop: number, body: Record<string, unknown>) {
  if (!may(req.user, shop, "support.answer")) refuse("You may not answer customers in this shop.")
  const doc = await req.payload.findByID({ ...all, collection: "shops", id: shop, draft: false, disableErrors: true }), open = doc ? shopCountries(doc as Parameters<typeof shopCountries>[0]) : [], country = body.country === undefined ? open[0] : open.find((c) => c === body.country)
  if (!doc?.support?.on || !doc.support.list || !doc.support.wanted) refuse("This shop doesn't take such requests yet. Switch it on under Shops, in the part Help.", 409)
  if (!country) refuse("Choose the country the customer is in.", 400)
  if (await elsewhere(req.payload)) return (await changeThere<{ ref: string }>(req, shop, "wants/write-down", { country, body })).ref
  const into = body.into === undefined ? undefined : await oneOf(req.payload, shop, body.into) ?? refuse("This shop has no such wish.", 404), title = into?.title ?? short(body.title, 300), channel = CHANNELS.find((c) => c === body.channel && c !== "web") ?? refuse("Choose where the customer asked.", 400)
  if (into && !OPEN.includes(into.step)) refuse("That one is finished already. Open it again first.", 409)
  const words = (typeof body.words === "string" ? body.words.replace(/\r\n?/g, "\n").trim() : "") || title, by = day(body.by)
  const ask = newSchema.safeParse({ do: "new", shop: doc.key, same: crypto.randomUUID().replaceAll("-", "").padEnd(43, "x"), kind: "wanted", topic: "product", name: short(body.name), email: short(body.email)?.toLowerCase() ?? undefined, phone: short(body.phone) ?? undefined, words, lang: body.lang === "fr" ? "fr" : "en", country,
    ...(into?.handle ? { product: { handle: into.handle, title: into.title } } : {}),
    // Whoever wrote it down has talked to the customer, so nobody waits for an answer yet.
    wanted: { missing: into?.missing ?? "new", title, quantity: Number(body.quantity ?? 1), buyer: body.buyer ?? "retail", place: short(body.place) ?? undefined, by: by ?? undefined, quiet: true } })
  if (!ask.success || (ask.data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ask.data.email))) refuse("Write what the customer wants, how many, their name, and a correct email or phone number.", 400)
  const { talk } = await begin(req.payload, shop, ask.data, { channel, into: into?.id, req }).catch((e: unknown) => { if (e instanceof NotTaken) refuse(e.message, e.status); throw e })
  await note(req, { shop, what: "request", words: `Wrote down request ${talk.ref} for a customer` })
  return talk.ref
}

/** For whoever buys: what is open, one line for each. ERPNext's own words for the columns, so that it can be read in there. */
const HEAD = ["Item Code", "Description", "Quantity", "Required By", "Customers", "What is missing", "For", "How far", "Material Request", "Asked since", "Reference"]
export async function wantSheet(payload: Payload, user: unknown, shop: number, key: string) {
  // The file is made to be read into ERPNext, which never hears of what other businesses sell.
  const list = (await wantsOf(payload, user, shop, { most: MOST_OPEN })).list.filter((w) => !w.outside)
  return `\uFEFF${[HEAD, ...list.map((w) => [w.code, w.title, w.pieces, w.needed, w.people, w.missing, w.buyers.join(" and "), STEP_WORDS[w.step], w.material, w.since.slice(0, 10), `${key}-want-${w.id}`])].map((l) => l.map(cell).join(",")).join("\r\n")}\r\n`
}

const PRIVATE = { "cache-control": "private, no-store" }, number = (x: unknown) => { const id = Number(x); return Number.isSafeInteger(id) ? id : -1 }
/** Over the web: /api/shops/<number>/wants… */
export const wantEndpoints: Endpoint[] = [
  { path: "/:id/wants.csv", method: "get", handler: async (req) => {
    if (!req.user) return new Response(null, { status: 401 })
    const shop = number(req.routeParams?.id); mustSeeWants(req.user, shop)
    const { key } = await req.payload.findByID({ ...all, collection: "shops", id: shop })
    return new Response(await wantSheet(req.payload, req.user, shop, key), { headers: { ...PRIVATE, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${key}-asked-for.csv"` } })
  } },
  { path: "/:id/wants", method: "get", handler: async (req) => {
    if (!req.user) return new Response(null, { status: 401 })
    return Response.json(await wantsOf(req.payload, req.user, number(req.routeParams?.id), { view: wantView(req.searchParams.get("view")), find: req.searchParams.get("find") ?? undefined }), { headers: PRIVATE })
  } },
  { path: "/:id/wants", method: "post", handler: async (req) => {
    if (!req.user) return new Response(null, { status: 401 })
    return Response.json({ done: true, ref: await writeDown(req, number(req.routeParams?.id), await sent(req)) }, { headers: PRIVATE })
  } },
  { path: "/:id/wants/:want", method: "get", handler: async (req) => {
    if (!req.user) return new Response(null, { status: 401 })
    const w = await wantOf(req.payload, req.user, number(req.routeParams?.id), number(req.routeParams?.want))
    return w ? Response.json(w, { headers: PRIVATE }) : refuse("This shop has no such wish.", 404)
  } },
  { path: "/:id/wants/:want", method: "post", handler: async (req) => {
    if (!req.user) return new Response(null, { status: 401 })
    const shop = number(req.routeParams?.id), body = await sent(req), act = typeof body.do === "string" && Object.hasOwn(DO, body.do) ? DO[body.do]! : refuse("Nothing we can do came with this", 400)
    if (!may(req.user, shop, act.need)) refuse(act.need === "support.answer" ? "You may not answer customers in this shop." : "You may not decide about what customers of this shop ask for.")
    if (await elsewhere(req.payload)) return Response.json(await changeThere(req, shop, "wants/act", { id: number(req.routeParams?.want), body }), { headers: PRIVATE })
    await atOnce(req.payload, async (tx) => {
      const want = await oneOf(req.payload, shop, number(req.routeParams?.want), tx)
      if (!want) refuse("This shop has no such wish.", 404)
      await act.run({ req, shop, want, body, line: (words) => note(req, { shop, what: "want", words }) })
    }, req, line(shop))
    return Response.json({ done: true }, { headers: PRIVATE })
  } },
]
