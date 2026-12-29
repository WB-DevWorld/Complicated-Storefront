import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { z } from "zod"
import { Rounds, type Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import { type Buyer, type Missing, OPEN_STEPS, SHORT, type Step } from "./shapes.js"
import { add, change, find, inLine, type LineStatus, note, wishes, type WantLine } from "./store.js"

/**
 * What customers ask for, sent to ERPNext, which puts it on a draft Material Request that a buyer
 * submits. Only numbers go: no name, no contact. The other side's rules: docs/CUSTOMER_REQUESTS.md in
 * cetech_commerce_bridge, "The online door, for a shop's team". Ours: docs/architecture/ASKED-FOR.md.
 * A shop sends nothing until the platform owner types its login on this server.
 */

// ---- The way to ERPNext ----
type Login = { url: string; login: string }
/** ERPNEXT_LOGINS is `<shop's key>=<API key>:<API secret>`, one for each shop, with a space between them. TRADE_LOGINS (trade.ts) is written the same way. */
export function erpnextOf(shop: string, logins = process.env.ERPNEXT_LOGINS): Login | null {
  const { ERPNEXT_URL: url } = process.env, login = logins?.split(/\s+/).find((x) => x.startsWith(`${shop}=`))?.slice(shop.length + 1)
  if (!url || !login || !/^[^\s:]+:[^\s:]+$/.test(login) || !URL.canParse(url)) return null
  const { protocol, hostname } = new URL(url)
  // The login must not travel readable, except on this computer.
  return protocol === "https:" || (protocol === "http:" && /^(127\.0\.0\.1|(.+\.)?localhost)$/.test(hostname)) ? { url: url.replace(/\/+$/, ""), login } : null
}
/** ERPNext refused this one line, in its own words. */
export class NotThisOne extends Error { constructor(readonly status: number, words: string) { super(words) } }
/** ERPNext doesn't answer, or not to this shop. The rest of the shop's lines wait too. */
export class Away extends Error { constructor(readonly status: number) { super(`ERPNext answered ${status || "nothing"}`) } }
/** Frappe hides its sentence in a list of JSON in JSON, sometimes with markup. */
function wordsOf(body: string) {
  try {
    const all = z.array(z.string()).parse(JSON.parse(z.object({ _server_messages: z.string() }).parse(JSON.parse(body))._server_messages))
    return all.map((x) => z.object({ message: z.string() }).parse(JSON.parse(x)).message.replace(/<[^>]*>/g, "")).join(" ").replace(/\s+/g, " ").trim().slice(0, 300)
  } catch { return "" }
}
export async function call<T>({ url, login }: Login, what: string, shape: z.ZodType<T>, { body, query }: { body?: object; query?: Record<string, string> }): Promise<T> {
  let answer: Response, text: string
  try {
    answer = await fetch(`${url}/api/method/cetech_commerce_bridge.${what}${query ? `?${new URLSearchParams(query)}` : ""}`, { method: body ? "POST" : "GET", redirect: "error", signal: AbortSignal.timeout(15_000), headers: { authorization: `token ${login}`, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
    text = await answer.text()
  } catch { throw new Away(0) }
  // A fault with one line must not hold up the others.
  if (answer.status === 417 || (body && [404, 500].includes(answer.status))) throw new NotThisOne(answer.status, wordsOf(text) || (answer.status === 500 ? "ERPNext had a fault." : "ERPNext refused it without a reason."))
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
export type Line = Omit<WantLine, "shop" | "wantId">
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
const HOUR = 3_600_000
/** For one shop in one round, so that one shop can't hold up the others for long. */
const MOST_CALLS = 200
/** The Bridge's own words. */
const WHY = { back: "sold_out", version: "version", new: "unknown" } as const satisfies Record<Missing, string>
const AS = { retail: "retail", bulk: "bulk", wholesale: "business" } as const satisfies Record<Buyer, string>
type Row = Need & { id: number; missing: Missing; material: string | null }
export const STEP_WORDS: Record<Step, string> = { asked: "Not decided yet", buying: "We are buying it", coming: "On its way to us", here: "It is here", declined: "We can't get it" }

/** Every wish of one shop that is open or still has a line, with its numbers. One person who asked twice counts once, as on the staff's page. */
async function needs(tx: Tx, shop: string) {
  const rows = await tx.query<Omit<Row, "buying"> & { buyers: Buyer[] | null }>(`with one as (select want_id, coalesce(email, regexp_replace(phone, '\\D', '', 'g')) as who, told is not null as told, max(quantity) as pieces, min(needed_by) filter (where needed_by >= $2) as needed from service.requests where shop = $1 and want_id is not null and not gone group by 1, 2, 3),
      sums as (select want_id, count(*) filter (where not told)::int as people, coalesce(sum(pieces) filter (where not told), 0)::int as pieces, coalesce(sum(pieces) filter (where told), 0)::int as told, count(*) filter (where told)::int as heard, min(needed) filter (where not told) as needed from one group by 1),
      kinds as (select want_id, array_agg(distinct buyer) as buyers, string_agg(distinct place, ', ') as town from service.requests where shop = $1 and want_id is not null and not gone and told is null group by 1)
    select w.id, w.title, w.missing, w.step, w.material, coalesce(w.sku, case when w.variant is null then w.code end) as sku, (w.outside or coalesce(w.sku, '') ~ '^ver_[0-9a-f-]{36}$') as outside, coalesce(s.people, 0) as people, coalesce(s.pieces, 0) as pieces, coalesce(s.told, 0) as told, coalesce(s.heard, 0) as heard, s.needed, k.buyers, k.town
    from service.wants w left join sums s on s.want_id = w.id left join kinds k on k.want_id = w.id
    where w.shop = $1 and (w.step = any($3) or exists (select 1 from service.want_lines l where l.want_id = w.id and l.status not in ('told', 'closed', 'lost'))) order by w.id`, [shop, new Date().toISOString().slice(0, 10), OPEN_STEPS])
  return rows.map(({ buyers, ...w }): Row => ({ ...w, town: w.town?.slice(0, SHORT) ?? null, buying: buyers?.map((b) => AS[b]).sort().join(" ") || null }))
}

/** Sends what customers wait for, shop after shop. No transaction is open while ERPNext thinks. */
@Injectable()
export class ToErpnext implements OnModuleInit {
  constructor(@Inject(Registry) private readonly registry: Registry, @Inject(Rounds) private readonly rounds: Rounds) {}
  onModuleInit() { this.rounds.every("service.erpnext", () => (process.env.ERPNEXT_URL && process.env.ERPNEXT_LOGINS ? Number(process.env.ERPNEXT_SECONDS || 300) : 0), () => this.all()) }
  private in<T>(shop: string, work: (tx: Tx) => Promise<T>) { return this.registry.inShop(shop, "service", work) }

  async all() {
    const shops = [...new Set((process.env.ERPNEXT_LOGINS ?? "").split(/\s+/).map((x) => x.split("=")[0]!).filter(Boolean))]
    for (const shop of shops) {
      const to = erpnextOf(shop)
      if (to) await this.follow(shop, to).catch((error: Error) => console.error(JSON.stringify({ event: "wants_not_sent", storefront: shop, ...(error instanceof Away ? { status: error.status } : { reason: error.name }) })))
    }
  }
  /** One shop: first where its lines stand, then what has changed on our side. */
  private async follow(shop: string, to: Login) {
    const keep = async (line: Line, data: Partial<Line>) => { Object.assign(line, data); await this.in(shop, (tx) => change(tx, "want_lines", line.id, data)) }
    const had = await this.in(shop, (tx) => find(tx, "want_lines", "shop = $1 order by id", [shop])), asked = had.filter((line) => !over(line) && line.status !== "new")
    for (let i = 0; i < asked.length; i += 100) {
      const part = asked.slice(i, i + 100), said = await call(to, "customer_requests.statuses", standsSchema, { query: { request_ids: JSON.stringify(part.map((line) => line.ref)) } })
      for (const line of part) {
        const now = said[line.ref], status: LineStatus = now?.status ?? "lost", next = { status, material: now?.material_request ?? (["in_stock", "arrived", "told"].includes(status) ? line.material : null), due: now?.expected_by ?? null }
        if (next.status === line.status && next.material === line.material && next.due === line.due) continue
        const before = line.material
        await keep(line, next)
        if (line.wantId !== null) await this.tellStaff(shop, line.wantId, before, next)
      }
    }
    const lines = Map.groupBy(had, (x) => x.wantId)
    let calls = 0
    for (const w of await this.in(shop, (tx) => needs(tx, shop))) {
      const own = lines.get(w.id) ?? []
      // Staff made its Material Request by hand before, and go on by hand.
      if (w.material && own.every((l) => l.status === "new")) continue
      for (const x of todoFor(w, own)) {
        if (x.line?.problem && Date.now() - (x.line.tried?.getTime() ?? 0) < HOUR) continue
        if (++calls > MOST_CALLS) return
        // Written down before it is sent: when no answer comes, the next round sends the same reference.
        const line = x.line ?? await this.in(shop, (tx) => add(tx, "want_lines", { shop, wantId: w.id, ref: `want-${w.id}-${crypto.randomUUID().slice(0, 13)}`, sku: w.sku, asked: w.title, town: w.town, ...(x as Extract<Todo, { do: "send" }>).numbers }))
        try {
          if (x.do === "tell") { await call(to, "customer_requests.told", z.object({ status: z.literal("told") }), { body: { request_id: line.ref } }); await keep(line, { status: "told", problem: null }); continue }
          const n = x.do === "send" ? x.numbers : null
          const { changed, why } = await call(to, "customer_requests.receive", receivedSchema, { body: n ? { request_id: line.ref, ...(line.sku ? { sku: line.sku } : {}), asked_for: line.asked, missing: WHY[w.missing], quantity: n.quantity, customers: n.customers, needed_by: n.needed ?? "", buying_as: n.buying?.split(" ") ?? ["retail"], ...(line.town ? { town: line.town } : {}) } : { request_id: line.ref, quantity: 0 } })
          // Refused numbers stay as ERPNext has them. What is missing goes out as a line of its own in the next round.
          if (changed === false) await keep(line, { ...(why === "finished" ? {} : { fixed: true }), ...(line.status === "new" ? { status: "waiting" } : {}), problem: null })
          else if (n) await keep(line, { ...n, ...(line.status === "new" ? { status: "waiting" } : {}), problem: null })
          else {
            const before = line.material
            await keep(line, { quantity: 0, status: "closed", material: null, due: null, problem: null })
            if (before) await this.tellStaff(shop, w.id, before, line)
          }
        } catch (error) {
          if (!(error instanceof NotThisOne)) throw error
          // It never arrived, and nobody needs it now.
          if (x.do === "back" && line.status === "new" && error.status === 417) await keep(line, { quantity: 0, status: "closed", problem: null })
          else await keep(line, { problem: error.message, tried: new Date() })
        }
      }
    }
  }
  /** The Material Request's number on the wish, where staff look for it. What a person typed there stays. */
  private tellStaff(shop: string, id: number, before: string | null, now: { status: LineStatus; material: string | null }) {
    return this.in(shop, async (tx) => {
      await inLine(tx, wishes(shop))
      const [w] = await find(tx, "wants", "id = $1", [id])
      if (!w) return
      // Two lines of one wish can stand on the same one.
      const other = now.material ? undefined : (await find(tx, "want_lines", "want_id = $1 and material is not null order by id desc limit 1", [id]))[0]?.material
      const step = now.status === "on_order" && w.step === "asked" ? "buying" as const : w.step, material = !w.material || w.material === before ? now.material ?? other ?? null : w.material
      if (material === w.material && step === w.step) return
      await change(tx, "wants", id, { material, step })
      await note(tx, shop, null, "want", `Asked for: ERPNext ${material ? `has “${w.title}” on Material Request ${material}` : `no longer has “${w.title}” on a Material Request`}${step !== w.step ? `, now “${STEP_WORDS[step]}”` : ""}`)
    })
  }
}
