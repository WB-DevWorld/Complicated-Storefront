import { sql } from "@payloadcms/db-postgres"
import type { CollectionConfig, Payload, PayloadRequest } from "payload"
import { z } from "zod"
import { type Buyer, MISSING, OPEN_STEPS, SHORT, type Step } from "@/settings/support"
import { idOf, nobody } from "./access"
import { STEP_WORDS } from "./components/request-words"
import { note } from "./history"
import { elsewhere } from "./service"
import { atOnce } from "./together"

/**
 * What customers ask for, sent to ERPNext, which puts it on a draft Material Request that a buyer
 * submits. Only numbers go: no name, no contact. The other side's rules: docs/CUSTOMER_REQUESTS.md in
 * cetech_commerce_bridge, "The online door, for a shop's team". Ours: docs/architecture/ASKED-FOR.md.
 * A shop sends nothing until the platform owner types its login on this server.
 */
const closed = { create: nobody, read: nobody, update: nobody, delete: nobody }
/** ERPNext's words for where a line stands, and two of ours: "new", it hasn't answered yet; "lost", it doesn't know the line any more. */
export const LINE_STATUS = ["new", "waiting", "in_stock", "on_order", "arrived", "told", "closed", "lost"] as const
export type LineStatus = (typeof LINE_STATUS)[number]
export const WantLines: CollectionConfig = {
  slug: "want-lines", admin: { hidden: true }, access: closed, disableDuplicate: true, lockDocuments: false,
  fields: [
    { name: "shop", type: "relationship", relationTo: "shops", required: true, index: true }, { name: "want", type: "relationship", relationTo: "wants", index: true },
    /** ERPNext knows the line by this. Never used for anything else, so a repeated send makes no second line. */
    { name: "ref", type: "text", required: true, unique: true },
    // The goods never change under one reference: another product is another line.
    { name: "sku", type: "text" }, { name: "asked", type: "text", required: true }, { name: "town", type: "text" },
    // What ERPNext took last.
    { name: "quantity", type: "number", required: true }, { name: "customers", type: "number", required: true }, { name: "needed", type: "text" }, { name: "buying", type: "text" },
    { name: "status", type: "select", required: true, index: true, options: LINE_STATUS.map((value) => ({ value, label: value })), defaultValue: "new" },
    /** It is ordered or here, so its numbers stay. Whoever asks later needs a line of their own. */
    { name: "fixed", type: "checkbox", defaultValue: false },
    { name: "material", type: "text" }, /** The day the Material Request asks for, which is no promise of a supplier. */ { name: "due", type: "text" },
    /** ERPNext's reason for refusing it, and when. */
    { name: "problem", type: "text" }, { name: "tried", type: "date" },
  ],
}

// ---- The way to ERPNext ----
type Login = { url: string; login: string }
/** ERPNEXT_LOGINS is `<shop's key>=<API key>:<API secret>`, one for each shop, with a space between them. */
export function erpnextOf(shop: string): Login | null {
  const { ERPNEXT_URL: url, ERPNEXT_LOGINS: logins } = process.env, login = logins?.split(/\s+/).find((x) => x.startsWith(`${shop}=`))?.slice(shop.length + 1)
  if (!url || !login || !/^[^\s:]+:[^\s:]+$/.test(login) || !URL.canParse(url)) return null
  const { protocol, hostname } = new URL(url)
  // The login must not travel readable, except on this computer.
  return protocol === "https:" || (protocol === "http:" && /^(127\.0\.0\.1|(.+\.)?localhost)$/.test(hostname)) ? { url: url.replace(/\/+$/, ""), login } : null
}
/** ERPNext refused this one line, in its own words. */
class Refused extends Error { constructor(readonly status: number, words: string) { super(words) } }
/** ERPNext doesn't answer, or not to this shop. The rest of the shop's lines wait too. */
class Away extends Error { constructor(readonly status: number) { super(`ERPNext answered ${status || "nothing"}`) } }
/** Frappe hides its sentence in a list of JSON in JSON, sometimes with markup. */
function wordsOf(body: string) {
  try {
    const all = z.array(z.string()).parse(JSON.parse(z.object({ _server_messages: z.string() }).parse(JSON.parse(body))._server_messages))
    return all.map((x) => z.object({ message: z.string() }).parse(JSON.parse(x)).message.replace(/<[^>]*>/g, "")).join(" ").replace(/\s+/g, " ").trim().slice(0, 300)
  } catch { return "" }
}
async function call<T>({ url, login }: Login, what: string, shape: z.ZodType<T>, { body, query }: { body?: object; query?: Record<string, string> }): Promise<T> {
  let answer: Response, text: string
  try {
    answer = await fetch(`${url}/api/method/cetech_commerce_bridge.customer_requests.${what}${query ? `?${new URLSearchParams(query)}` : ""}`, { method: body ? "POST" : "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000), headers: { authorization: `token ${login}`, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
    text = await answer.text()
  } catch { throw new Away(0) }
  // A fault with one line must not hold up the others.
  if (answer.status === 417 || (body && [404, 500].includes(answer.status))) throw new Refused(answer.status, wordsOf(text) || (answer.status === 500 ? "ERPNext had a fault." : "ERPNext refused it without a reason."))
  if (!answer.ok) throw new Away(answer.status)
  let said: unknown
  try { said = JSON.parse(text) } catch { throw new Away(answer.status) }
  const read = z.object({ message: shape }).safeParse(said)
  if (!read.success) throw new Away(answer.status)
  return read.data.message
}
const receivedSchema = z.object({ received: z.literal(true), changed: z.boolean().optional(), why: z.string().optional() })
const standsSchema = z.record(z.string(), z.object({ status: z.enum(["waiting", "in_stock", "on_order", "arrived", "told", "closed"]), material_request: z.string().max(SHORT).optional(), expected_by: z.string().regex(/^\d{4}-\d\d-\d\d$/).optional() }))

// ---- What should stand there ----
export type Line = { id: number; ref: string; sku: string | null; asked: string; town: string | null; quantity: number; customers: number; needed: string | null; buying: string | null; status: LineStatus; fixed: boolean; material: string | null; due: string | null; problem: string | null; tried: string | null }
export type Need = { step: Step; title: string; /** ERPNext's or Medusa's code for the goods, when there is one. */ sku: string | null; /** Another business sells it. Nothing of it goes to ERPNext, and what stands there is taken back. */ outside?: boolean; /** Who still waits. */ people: number; pieces: number; /** Pieces for customers who heard already, and how many they are. */ told: number; heard: number; needed: string | null; buying: string | null; town: string | null }
type Numbers = Pick<Line, "quantity" | "customers" | "needed" | "buying">
export type Todo = { do: "tell" | "back"; line: Line } | { do: "send"; line?: Line; numbers: Numbers }
const over = (l: Line) => ["told", "closed", "lost"].includes(l.status), here = (l: Line) => l.status === "in_stock" || l.status === "arrived"
/** Ordered, and not all of it came, such as when some pieces were broken. ERPNext takes "told" for it once some came, and refuses while none did. */
const partly = (l: Line) => l.fixed && l.status === "on_order"
/** The most the other side takes in one line. */
const MOST = 100_000

/** Compares what customers want with the lines ERPNext has, and says what to send. Asked again after it was done, it says nothing. */
export function todoFor(w: Need, lines: Line[]): Todo[] {
  // Once ERPNext knows what was described in words, the item number staff write here changes nothing there.
  const fits = (l: Line) => l.sku === w.sku || (l.sku === null && l.status !== "waiting" && l.status !== "new"), open = !w.outside && OPEN_STEPS.includes(w.step), going = lines.filter((l) => !over(l) && !l.fixed)
  // Goods that are coming already serve whoever heard first. What is left of them serves those who wait.
  const before = lines.filter((l) => fits(l) && l.quantity > 0 && (l.fixed || over(l))), left = (k: "quantity" | "customers", heard: number) => Math.max(0, before.reduce((n, l) => n + l[k], 0) - heard)
  const short = open ? Math.min(MOST, w.pieces - left("quantity", w.told)) : 0
  const list: Todo[] = []
  if (w.step === "here" && !w.people) for (const line of lines) if (here(line) || partly(line)) list.push({ do: "tell", line })
  const keep = short > 0 ? going.find(fits) : undefined
  for (const line of going) if (line !== keep && !list.some((x) => x.line === line)) list.push({ do: "back", line })
  if (short > 0) {
    const numbers = { quantity: short, /* ERPNext adds the lines up, so nobody stands in two. */ customers: Math.max(1, Math.min(short, w.people - left("customers", w.heard))), needed: w.needed, buying: w.buying }
    if (!keep || keep.status === "new" || (["quantity", "customers", "needed", "buying"] as const).some((k) => keep[k] !== numbers[k])) list.push({ do: "send", line: keep, numbers })
  }
  return list
}

// ---- The round ----
const all = { overrideAccess: true, depth: 0 } as const
const HOUR = 3_600_000
/** For one shop in one round, so that one shop can't hold up the others for long. */
const MOST_CALLS = 200
/** The Bridge's own words. */
const WHY = { back: "sold_out", version: "version", new: "unknown" } as const satisfies Record<(typeof MISSING)[number], string>
const AS = { retail: "retail", bulk: "bulk", wholesale: "business" } as const satisfies Record<Buyer, string>
type Row = Need & { id: number; missing: (typeof MISSING)[number]; material: string | null }
type Db = { drizzle: { execute: (query: unknown) => Promise<{ rows: unknown[] }> }; pool: { connect: () => Promise<{ query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>; release: (destroy?: boolean) => void }> } }
const db = (payload: Payload) => payload.db as unknown as Db

/** Every wish of one shop that is open or still has a line, with its numbers. One person who asked twice counts once, as on the staff's page. */
async function needs(payload: Payload, shop: number) {
  const today = new Date().toISOString().slice(0, 10)
  const { rows } = await db(payload).drizzle.execute(sql`with one as (select want_id, coalesce(email, regexp_replace(phone, '\\D', '', 'g')) as who, told is not null as told, max(quantity) as pieces, min(needed_by) filter (where needed_by >= ${today}) as needed from requests where shop_id = ${shop} and want_id is not null and gone is not true group by 1, 2, 3),
      sums as (select want_id, count(*) filter (where not told)::int as people, coalesce(sum(pieces) filter (where not told), 0)::int as pieces, coalesce(sum(pieces) filter (where told), 0)::int as told, count(*) filter (where told)::int as heard, min(needed) filter (where not told) as needed from one group by 1),
      kinds as (select want_id, array_agg(distinct buyer::text) as buyers, string_agg(distinct place, ', ') as town from requests where shop_id = ${shop} and want_id is not null and gone is not true and told is null group by 1)
    select w.id, w.title, w.missing, w.step, w.material, coalesce(w.sku, case when w.variant is null then w.code end) as sku, (w.outside is true or coalesce(w.sku, '') ~ '^ver_[0-9a-f-]{36}$') as outside, coalesce(s.people, 0) as people, coalesce(s.pieces, 0) as pieces, coalesce(s.told, 0) as told, coalesce(s.heard, 0) as heard, s.needed, k.buyers, k.town
    from wants w left join sums s on s.want_id = w.id left join kinds k on k.want_id = w.id
    where w.shop_id = ${shop} and (w.step in ('asked', 'buying', 'coming') or exists (select 1 from want_lines l where l.want_id = w.id and l.status not in ('told', 'closed', 'lost'))) order by w.id`)
  return (rows as (Omit<Row, "buying"> & { buyers: Buyer[] | null })[]).map(({ buyers, ...w }): Row => ({ ...w, id: Number(w.id), town: w.town?.slice(0, SHORT) ?? null, buying: buyers?.map((b) => AS[b]).sort().join(" ") || null }))
}
export async function linesOf(payload: Payload, where: { shop: number } | { want: number }) {
  const [[key, id]] = Object.entries(where) as [[string, number]]
  const { docs } = await payload.find({ ...all, collection: "want-lines", where: { [key]: { equals: id } }, sort: "id", pagination: false })
  return docs.map((l) => ({ want: idOf(l.want) as number | undefined, line: { id: l.id, ref: l.ref, sku: l.sku ?? null, asked: l.asked, town: l.town ?? null, quantity: l.quantity, customers: l.customers, needed: l.needed ?? null, buying: l.buying ?? null, status: l.status, fixed: Boolean(l.fixed), material: l.material ?? null, due: l.due ?? null, problem: l.problem ?? null, tried: l.tried ?? null } satisfies Line }))
}

/** One shop: first where its lines stand, then what has changed on our side. */
async function follow(payload: Payload, shop: { id: number; key: string }, to: Login) {
  const change = async (line: Line, data: Partial<Omit<Line, "id" | "ref">>) => { Object.assign(line, data); await payload.update({ ...all, collection: "want-lines", id: line.id, data }) }
  const had = await linesOf(payload, { shop: shop.id }), asked = had.filter(({ line }) => !over(line) && line.status !== "new")
  for (let i = 0; i < asked.length; i += 100) {
    const part = asked.slice(i, i + 100), said = await call(to, "statuses", standsSchema, { query: { request_ids: JSON.stringify(part.map(({ line }) => line.ref)) } })
    for (const { want, line } of part) {
      const now = said[line.ref], status: LineStatus = now?.status ?? "lost", next = { status, material: now?.material_request ?? (["in_stock", "arrived", "told"].includes(status) ? line.material : null), due: now?.expected_by ?? null }
      if (next.status === line.status && next.material === line.material && next.due === line.due) continue
      const before = line.material
      await change(line, next)
      if (want !== undefined) await tellStaff(payload, shop.id, want, before, next)
    }
  }
  const lines = Map.groupBy(had, (x) => x.want)
  let calls = 0
  for (const w of await needs(payload, shop.id)) {
    const own = (lines.get(w.id) ?? []).map((x) => x.line)
    // Staff made its Material Request by hand before, and go on by hand.
    if (w.material && own.every((l) => l.status === "new")) continue
    for (const x of todoFor(w, own)) {
      if (x.line?.problem && Date.now() - Date.parse(x.line.tried ?? "") < HOUR) continue
      if (++calls > MOST_CALLS) return
      // Written down before it is sent: when no answer comes, the next round sends the same reference.
      const line = x.line ?? await begin(payload, shop.id, w, (x as Extract<Todo, { do: "send" }>).numbers)
      try {
        if (x.do === "tell") { await call(to, "told", z.object({ status: z.literal("told") }), { body: { request_id: line.ref } }); await change(line, { status: "told", problem: null }); continue }
        const n = x.do === "send" ? x.numbers : null
        const { changed, why } = await call(to, "receive", receivedSchema, { body: n ? { request_id: line.ref, ...(line.sku ? { sku: line.sku } : {}), asked_for: line.asked, missing: WHY[w.missing], quantity: n.quantity, customers: n.customers, needed_by: n.needed ?? "", buying_as: n.buying?.split(" ") ?? ["retail"], ...(line.town ? { town: line.town } : {}) } : { request_id: line.ref, quantity: 0 } })
        // Refused numbers stay as ERPNext has them. What is missing goes out as a line of its own in the next round.
        if (changed === false) await change(line, { ...(why === "finished" ? {} : { fixed: true }), ...(line.status === "new" ? { status: "waiting" } : {}), problem: null })
        else if (n) await change(line, { ...n, ...(line.status === "new" ? { status: "waiting" } : {}), problem: null })
        else {
          const before = line.material
          await change(line, { quantity: 0, status: "closed", material: null, due: null, problem: null })
          if (before) await tellStaff(payload, shop.id, w.id, before, line)
        }
      } catch (error) {
        if (!(error instanceof Refused)) throw error
        // It never arrived, and nobody needs it now.
        if (x.do === "back" && line.status === "new" && error.status === 417) await change(line, { quantity: 0, status: "closed", problem: null })
        else await change(line, { problem: error.message, tried: new Date().toISOString() })
      }
    }
  }
}
async function begin(payload: Payload, shop: number, w: Row, n: Numbers): Promise<Line> {
  const data = { shop, want: w.id, ref: `want-${w.id}-${crypto.randomUUID().slice(0, 13)}`, sku: w.sku, asked: w.title, town: w.town, ...n, status: "new" as const, fixed: false }, { id } = await payload.create({ ...all, collection: "want-lines", data })
  return { ...data, id, material: null, due: null, problem: null, tried: null }
}
/** The Material Request's number on the wish, where staff look for it. What a person typed there stays. */
const tellStaff = (payload: Payload, shop: number, id: number, before: string | null, now: { status: LineStatus; material: string | null }) => atOnce(payload, async (req) => {
  const w = await payload.findByID({ ...all, collection: "wants", id, req, disableErrors: true })
  if (!w) return
  // Two lines of one wish can stand on the same one.
  const other = now.material ? undefined : (await payload.find({ ...all, collection: "want-lines", where: { and: [{ want: { equals: id } }, { material: { exists: true } }] }, sort: "-id", limit: 1, req })).docs[0]?.material
  const step = now.status === "on_order" && w.step === "asked" ? "buying" as const : w.step, material = !w.material || w.material === before ? now.material ?? other ?? null : w.material
  if (material === (w.material ?? null) && step === w.step) return
  await payload.update({ ...all, collection: "wants", id, data: { material, step }, req })
  await note(req as PayloadRequest, { shop, what: "want", words: `Asked for: ERPNext ${material ? `has “${w.title}” on Material Request ${material}` : `no longer has “${w.title}” on a Material Request`}${step !== w.step ? `, now “${STEP_WORDS[step]}”` : ""}` })
}, undefined, `wants|${shop}`)

/** Any number; the same for every dashboard on this database, and not the domains' (domain-steps.ts). */
const LOCK = 7_204_114
/** All shops with a login. While another dashboard does it, such as the old one during a release, this one leaves it. */
export async function sendWants(payload: Payload) {
  if (await elsewhere(payload)) return // The back end sends its own.
  const { docs } = await payload.find({ ...all, collection: "shops", pagination: false, draft: false, select: { key: true } }), shops = docs.flatMap((s) => { const to = erpnextOf(s.key); return to ? [{ id: s.id, key: s.key, to }] : [] })
  if (!shops.length) return
  const line = await db(payload).pool.connect()
  let fine = false
  try {
    if ((await line.query("select pg_try_advisory_lock($1) as mine", [LOCK])).rows[0]?.mine) {
      try {
        for (const { to, ...shop } of shops) await follow(payload, shop, to).catch((error) => console.error(JSON.stringify({ event: "wants_not_sent", storefront: shop.key, ...(error instanceof Away ? { status: error.status } : { reason: (error as Error).name }) })))
      } finally { await line.query("select pg_advisory_unlock($1)", [LOCK]) }
    }
    fine = true
  } finally { line.release(!fine) }
}
/** Starts the rounds, only where there is an ERPNext to send to. */
export function followWants(ready: () => Promise<Payload>) {
  const { ERPNEXT_URL, ERPNEXT_LOGINS, ERPNEXT_SECONDS } = process.env, seconds = Number(ERPNEXT_SECONDS || 300)
  if (!ERPNEXT_URL || !ERPNEXT_LOGINS || !(seconds > 0)) return
  const next = () => void setTimeout(async () => {
    try { await sendWants(await ready()) } catch (error) { console.error(JSON.stringify({ event: "wants_not_sent", reason: (error as Error).name })) }
    next()
  }, seconds * 1000).unref()
  next()
}
