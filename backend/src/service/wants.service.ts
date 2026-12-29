import { randomBytes } from "node:crypto"
import { Inject, Injectable } from "@nestjs/common"
import type { Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import { begin, wordsIn } from "./requests.service.js"
import { type Buyer, CHANNELS, isOutside, type Missing, newSchema, OPEN_STEPS, SHORT, type Step, STEPS } from "./shapes.js"
import { add, change, find, inLine, messagesOf, note, type Person, personOf, refuse, talking, type Want, wishes } from "./store.js"
import { STEP_WORDS } from "./to-erpnext.js"
import { isOpen, wantIn } from "./wishes.js"

export const WANT_VIEWS = ["open", "decide", "tell", "over"] as const
export type WantView = (typeof WANT_VIEWS)[number]
type Line = { id: number; title: string; missing: Missing; step: Step; code: string | null; outside: boolean; material: string | null; expected: string | null; people: number; pieces: number; untold: number; toCall: number; known: boolean; needed: string | null; since: string; buyers: Buyer[]; product: string | null; variant: string | null }
const FITS: Record<WantView, string> = { open: "w.step not in ('here', 'declined')", over: "w.step in ('here', 'declined')", decide: "w.step = 'asked'",
  // We can't get it, and somebody who asked hasn't heard.
  tell: "w.step = 'declined' and exists (select 1 from service.requests u where u.want_id = w.id and u.told is null and not u.gone)" }

/** Most asked for first. One person who asked twice counts once, with the larger number. */
async function listOf(tx: Tx, shop: string, { view, find: sought, page, most }: { view: WantView; find?: string | undefined; page: number; most: number }) {
  const like = sought?.trim() ? `%${sought.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null
  const rows = await tx.query<Omit<Line, "since"> & { since: Date }>(`with one as (select want_id, coalesce(email, regexp_replace(phone, '\\D', '', 'g')) as who, max(quantity) as pieces, min(needed_by) as needed, min(created_at) as since from service.requests where shop = $1 and want_id is not null and not gone group by 1, 2),
      sums as (select want_id, count(*)::int as people, sum(pieces)::int as pieces, min(needed) as needed, min(since) as since from one group by 1),
      kinds as (select want_id, array_agg(distinct buyer) as buyers from service.requests where shop = $1 and want_id is not null and not gone group by 1)
    select w.id, w.title, w.missing, w.step, w.code, (w.outside or coalesce(w.sku, '') ~ '^ver_[0-9a-f-]{36}$') as outside, w.material, w.expected, s.people, s.pieces, s.needed, s.since, k.buyers, w.product, w.variant, (w.variant is not null or w.code is not null) as known,
      (select count(*)::int from service.requests u where u.want_id = w.id and u.told is null and not u.gone) as untold,
      (select count(*)::int from service.requests u where u.want_id = w.id and u.told is not null and not u.gone and u.state = 'waiting' and u.email is null) as "toCall"
    from service.wants w join sums s on s.want_id = w.id join kinds k on k.want_id = w.id
    where w.shop = $1 and ${FITS[view]} and ($2::text is null or w.title ilike $2 or w.code ilike $2 or w.material ilike $2)
    order by s.people desc, s.pieces desc, w.id limit $3 offset $4`, [shop, like, most + 1, (page - 1) * most])
  return { list: rows.slice(0, most), more: rows.length > most }
}
const requestsOf = (tx: Tx, want: number) => find(tx, "requests", "want_id = $1 order by id", [want])

const short = (x: unknown, most = SHORT) => { const s = typeof x === "string" ? x.replace(/[\s\p{Cc}]+/gu, " ").trim() : ""; if (s.length > most) refuse(`Keep it under ${most} letters.`); return s || null }
const day = (x: unknown) => { const s = short(x); if (s && (!/^\d{4}-\d\d-\d\d$/.test(s) || Number.isNaN(Date.parse(s)) || new Date(s).toISOString().slice(0, 10) !== s)) refuse("Write the day as year, month and day, such as 2027-01-31."); return s }

type Doing = { tx: Tx; shop: string; want: Want; person: Person; body: Record<string, unknown>; line: (words: string) => Promise<unknown> }
const DO: Record<string, (x: Doing) => Promise<void>> = {
  /** How far buying it is, and ERPNext's numbers for it. */
  set: async ({ tx, shop, want, body, line }) => {
    const step = STEPS.find((s) => s === body.step) ?? refuse("Choose how far it is."), title = short(body.title, 300) ?? want.title
    // What didn't come along stays as it is. An empty box empties it.
    const code = "code" in body ? short(body.code) : want.code, material = "material" in body ? short(body.material) : want.material, expected = "expected" in body ? day(body.expected) : want.expected
    // Open again: the next customer joins it, unless a newer one has taken that place.
    const key = isOpen(step) && want.variant && !(await find(tx, "wants", "shop = $1 and key = $2 and id <> $3", [shop, want.variant, want.id])).length ? want.variant : null
    await change(tx, "wants", want.id, { step, title, code, material, expected, key })
    const said = [step !== want.step && `“${STEP_WORDS[step]}”`, material !== want.material && (material ? `Material Request ${material}` : "no Material Request"), expected !== want.expected && (expected ? `expected ${expected}` : "no expected day"), code !== want.code && (code ? `item ${code}` : "no item number"), title !== want.title && "a new name"].filter(Boolean)
    if (said.length) await line(`Asked for: “${title}” now has ${said.join(", ")}`)
  },
  /** The same words to everybody who asked and still waits. */
  tell: async ({ tx, shop, want, person, body, line }) => {
    const words = wordsIn(body.words), seen = Number.isSafeInteger(body.seen) ? (body.seen as number) : refuse("Load the page again first.")
    const over = !isOpen(want.step), list = (await requestsOf(tx, want.id)).filter((r) => !r.gone && !r.told), reached = new Set<string>()
    if (!list.length) refuse("Nobody waits for this any more.", 409)
    for (const r of list) {
      await inLine(tx, talking(shop, r.ref))
      const again = reached.has(personOf(r)), newer = (await messagesOf(tx, r.id)).some((m) => m.from === "customer" && m.id > seen); reached.add(personOf(r))
      if (!again) await add(tx, "request_messages", { shop, requestId: r.id, from: "staff", who: person.name, words, ...(r.email ? { mail: "waiting" } : {}) })
      await change(tx, "requests", r.id, { ...(newer ? {} : { state: "answered", waits: null, firstAnswer: r.firstAnswer ?? new Date() }), ...(over ? { told: new Date() } : {}) })
    }
    await line(`Wrote to everybody who asked for “${want.title}” (${reached.size})`)
  },
  /** Two customers called the same thing by different names. */
  join: async ({ tx, shop, want, body, line }) => {
    const into = Number.isSafeInteger(body.into) && body.into !== want.id ? await wantIn(tx, shop, body.into as number) : undefined
    if (!into) return refuse("Choose what it is the same as.")
    if (want.variant && into.variant && want.variant !== into.variant) refuse("These are two different products in the shop, so each is bought by itself.", 409)
    if (!isOpen(into.step)) refuse("That one is finished already. Open it again first.", 409)
    // Goods of two businesses are bought by two businesses. Words of a customer can mean either.
    if (isOutside(want) !== isOutside(into) && want.handle && into.handle) refuse("One of these is sold by another business, so each is bought by itself.", 409)
    await tx.query("update service.requests set want_id = $2, updated_at = clock_timestamp() where want_id = $1", [want.id, into.id])
    // What ERPNext has of both. The next round makes one line of it there.
    const sent = await tx.query("update service.want_lines set want_id = $2 where want_id = $1 returning id", [want.id, into.id])
    await tx.query("delete from service.wants where id = $1", [want.id])
    const from = !into.variant && want.variant ? { sku: want.sku, variant: want.variant, product: want.product, handle: want.handle, key: want.key ?? want.variant } : {}
    // One of them may stand in an order to a supplier already, and nobody must lose sight of it.
    if (!sent.length && into.material && want.material && into.material !== want.material) refuse(`Both have a Material Request, ${into.material} and ${want.material}. Settle that in ERPNext first.`, 409)
    await change(tx, "wants", into.id, { ...from, outside: isOutside(into) || isOutside(want), code: into.code ?? want.code, material: into.material ?? want.material, expected: into.expected ?? want.expected })
    await line(`Asked for: “${want.title}” is the same as “${into.title}”`)
  },
  /** One request that got in by mistake becomes a wish of its own. */
  split: async ({ tx, shop, want, body, line }) => {
    const list = await requestsOf(tx, want.id), r = list.find((x) => x.ref === body.ref)
    if (!r || list.length < 2) return refuse("There is nothing to take out.")
    const own = await add(tx, "wants", { shop, title: short(body.title, 300) ?? r.productTitle ?? want.title, missing: r.missing!, handle: r.product, outside: Boolean(r.product) && isOutside(want),
      // Whoever waits for the same sold-out product still hears when it is back.
      ...(r.missing === "back" && r.product && r.product === want.handle ? { product: want.product, variant: want.variant, code: want.code, sku: want.sku } : {}) })
    await change(tx, "requests", r.id, { wantId: own.id }); await line(`Asked for: took request ${r.ref} out of “${want.title}”`)
  },
}

/**
 * What customers ask for that a shop doesn't have. It groups those that want the same thing, so that however many people
 * ask, through whichever door, it is bought once. Nothing here buys anything: ERPNext does.
 */
@Injectable()
export class Wants {
  constructor(@Inject(Registry) private readonly registry: Registry) {}
  private in<T>(shop: string, work: (tx: Tx) => Promise<T>) { return this.registry.inShop(shop, "service", work) }

  list(shop: string, asked: { view: WantView; find?: string | undefined; page: number; most: number }) { return this.in(shop, (tx) => listOf(tx, shop, asked)) }
  /** The next wish to decide about, or to tell customers about, after this one: in the list's own order, round and round. */
  next(shop: string, after: number, view: WantView) {
    return this.in(shop, async (tx) => {
      const list = (await listOf(tx, shop, { view: view === "tell" ? "tell" : "decide", page: 1, most: 200 })).list.map((w) => w.id), at = list.indexOf(after)
      return { id: [...list.slice(at + 1), ...list.slice(0, Math.max(at, 0))].find((id) => id !== after) ?? null }
    })
  }
  stands(shop: string, id: number) { return this.in(shop, async (tx) => { const w = await wantIn(tx, shop, id); return { now: w ? { id: w.id, title: w.title, step: w.step } : null } }) }
  /** One wish with the requests that belong to it, without a name or a contact. */
  one(shop: string, id: number) {
    return this.in(shop, async (tx) => {
      const want = await wantIn(tx, shop, id)
      if (!want) return { want: null }
      const list = await requestsOf(tx, want.id), most = new Map<string, number>()
      for (const r of list) if (!r.gone) most.set(personOf(r), Math.max(most.get(personOf(r)) ?? 0, r.quantity ?? 1))
      // The newest message this page counts on: telling everybody must not answer something that came in later.
      const [last] = await tx.query<{ id: number }>("select coalesce(max(m.id), 0)::int as id from service.request_messages m join service.requests r on r.id = m.request_id where r.want_id = $1", [want.id])
      return { want: { ...want, outside: isOutside(want), people: most.size, pieces: [...most.values()].reduce((a, b) => a + b, 0), seen: last!.id,
        others: (await listOf(tx, shop, { view: "open", page: 1, most: 200 })).list.filter((x) => x.id !== want.id).map(({ id, title }) => ({ id, title })),
        lines: (await find(tx, "want_lines", "want_id = $1 order by id", [want.id])).map((l) => ({ ref: l.ref, quantity: l.quantity, customers: l.customers, status: l.status, material: l.material, due: l.due, problem: l.problem })),
        list: list.map((r) => ({ ref: r.ref, quantity: r.quantity ?? 1, buyer: r.buyer, place: r.place, by: r.neededBy, channel: r.channel, country: r.country, at: r.createdAt, state: r.state, told: Boolean(r.told), gone: r.gone, email: Boolean(r.email) })) } }
    })
  }
  act(shop: string, id: number, person: Person, body: Record<string, unknown>) {
    const act = typeof body.do === "string" && Object.hasOwn(DO, body.do) ? DO[body.do]! : refuse("Nothing we can do came with this")
    return this.in(shop, async (tx) => {
      await inLine(tx, wishes(shop))
      const want = await wantIn(tx, shop, id) ?? refuse("This shop has no such wish.", 404)
      await act({ tx, shop, want, person, body, line: (words) => note(tx, shop, person, "want", words) })
      return { done: true }
    })
  }
  /** What staff heard in the store, on the phone or in a chat. The same list, so that it is counted and bought together. */
  writeDown(shop: string, person: Person, country: string, body: Record<string, unknown>) {
    return this.in(shop, async (tx) => {
      const into = body.into === undefined ? undefined : (Number.isSafeInteger(body.into) ? await wantIn(tx, shop, body.into as number) : undefined) ?? refuse("This shop has no such wish.", 404)
      const title = into?.title ?? short(body.title, 300), channel = CHANNELS.find((c) => c === body.channel && c !== "web") ?? refuse("Choose where the customer asked.")
      if (into && !isOpen(into.step)) refuse("That one is finished already. Open it again first.", 409)
      const words = (typeof body.words === "string" ? body.words.replace(/\r\n?/g, "\n").trim() : "") || title, by = day(body.by)
      const ask = newSchema.safeParse({ do: "new", shop, same: randomBytes(32).toString("base64url"), kind: "wanted", topic: "product", name: short(body.name), email: short(body.email)?.toLowerCase() ?? undefined, phone: short(body.phone) ?? undefined, words, lang: body.lang === "fr" ? "fr" : "en", country,
        ...(into?.handle ? { product: { handle: into.handle, title: into.title } } : {}),
        // Whoever wrote it down has talked to the customer, so nobody waits for an answer yet.
        wanted: { missing: into?.missing ?? "new", title, quantity: Number(body.quantity ?? 1), buyer: body.buyer ?? "retail", place: short(body.place) ?? undefined, by: by ?? undefined, quiet: true } })
      if (!ask.success || (ask.data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ask.data.email))) return refuse("Write what the customer wants, how many, their name, and a correct email or phone number.")
      const { talk } = await begin(tx, shop, ask.data, { channel, into: into?.id })
      await note(tx, shop, person, "request", `Wrote down request ${talk.ref} for a customer`)
      return { ref: talk.ref }
    })
  }
}
