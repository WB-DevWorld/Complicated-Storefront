import { randomInt } from "node:crypto"
import { Inject, Injectable } from "@nestjs/common"
import { mails, type MailState } from "../messages/index.js"
import { Database, type Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import { keyOf, sentHere } from "./answers.js"
import { type AskRequest, type Channel, MESSAGE, type NewRequest, type Stage, STAGES, type Talk, type Told, WAYS_BACK } from "./shapes.js"
import { add, byRef, change, find, history, inLine, messagesOf, note, type Message, type Person, read, refuse, type Request, talking, wishes } from "./store.js"
import { attach, awaited, leave, tellBack, wantedOf } from "./wishes.js"

const LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
const newRef = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("")
/** Many more than a shop's staff could answer: beyond it somebody is filling the list on purpose. */
const MOST_WAITING = 1000, MOST_MESSAGES = 100, PAGE = 50
/** An email that is "sending" for longer has perhaps not gone out. */
const UNSURE = 10 * 60_000
export const VIEWS = ["waiting", "mine", "returns", "answered", "closed"] as const
export type View = (typeof VIEWS)[number]
/** Agreed, and not finished: the goods are on their way back, or here and not paid back, or the customer hasn't heard of the money. */
const UNDER_WAY = "kind = 'return' and stage in ('agreed', 'arrived', 'refunded') and state <> 'closed'"
const BY_STAGE = `array_position(array['${STAGES.join("', '")}'], stage) desc`
const STAGE_WORDS: Record<Stage, string> = { asked: "asked", agreed: "agreed", refused: "refused", arrived: "arrived", refunded: "paid back" }
export const wordsIn = (x: unknown) => { const w = typeof x === "string" ? x.replace(/\r\n?/g, "\n").trim() : ""; if (!w) refuse("Write something first."); if (w.length > MESSAGE) refuse(`Keep it under ${MESSAGE} letters.`); return w }

async function talkOf(tx: Tx, r: Request): Promise<Talk> {
  const list = await messagesOf(tx, r.id)
  return { ref: r.ref, kind: r.kind, topic: r.topic, state: r.state, stage: r.stage, order: r.order, product: r.productTitle, helped: r.helped, full: list.length >= MOST_MESSAGES, wanted: await wantedOf(tx, r),
    list: list.filter((m) => m.from !== "note").map((m) => ({ from: m.from === "staff" ? "shop" : "customer", words: m.words, at: m.createdAt.toISOString() })) }
}
/** How far the email of each answer is. What was handed over, `messages` knows. */
async function mailsOf(tx: Tx, list: Message[]) {
  const there = await mails.states(tx, list.filter((m) => m.mail === "handed").map(keyOf))
  return (m: Message): MailState | null => (m.mail === "handed" ? there.get(keyOf(m)) ?? "unsure" : m.mail === "sending" && Date.now() - m.updatedAt.getTime() > UNSURE ? "unsure" : m.mail)
}
/** Requests whose last word is an answer that did not reach the customer, or nobody knows. Once somebody has written since, it is dealt with. */
async function lost(tx: Tx, shop: string) {
  const last = await find(tx, "request_messages", `shop = $1 and mail in ('failed', 'sending', 'handed') and created_at > now() - interval '30 days' and not exists (select 1 from service.request_messages l where l.request_id = service.request_messages.request_id and l.id > service.request_messages.id) order by id`, [shop])
  const mail = await mailsOf(tx, last), of = last.filter((m) => ["failed", "unsure"].includes(mail(m)!)).map((m) => m.requestId)
  return of.length ? (await tx.query<{ ref: string }>("select ref from service.requests where shop = $1 and id = any($2) order by id", [shop, of])).map((r) => r.ref) : []
}
const had = async (tx: Tx, shop: string, same: string) => (await find(tx, "request_messages", "shop = $1 and same = $2", [shop, same]))[0]

/** Begins a request. The same message again gives the one that is there. `into`: staff say which wish of others it is. `yes`: nobody had this wish before. */
export async function begin(tx: Tx, shop: string, ask: NewRequest, { channel = "web", into }: { channel?: Channel; into?: number | undefined } = {}): Promise<Told & { talk: Talk }> {
  // The same message at the same moment, through two copies of the shop, stands in line, and the second finds the first.
  await inLine(tx, `same|${shop}|${ask.same}`)
  const known = await had(tx, shop, ask.same)
  if (known) return { talk: await talkOf(tx, (await find(tx, "requests", "id = $1", [known.requestId]))[0]!), yes: false }
  if (ask.wanted) await inLine(tx, wishes(shop))
  if ((await tx.query<{ n: number }>("select count(*)::int n from service.requests where shop = $1 and state = 'waiting'", [shop]))[0]!.n >= MOST_WAITING) refuse("Too many requests are waiting in this shop", 429)
  const wish = ask.wanted && await attach(tx, shop, ask.wanted, channel, into)
  const r = await add(tx, "requests", { shop, ref: newRef(), kind: ask.kind, topic: ask.topic, state: "waiting", stage: ask.kind === "return" ? "asked" : null, name: ask.name, email: ask.email?.toLowerCase() ?? null, phone: ask.phone ?? null, lang: ask.lang, country: ask.country,
    product: ask.product?.handle ?? null, productTitle: ask.product?.title ?? null, order: ask.order?.number ?? null, orderOwn: ask.order?.own ?? false, waits: new Date(), ...wish?.keeps })
  await add(tx, "request_messages", { shop, requestId: r.id, from: "customer", words: ask.words, same: ask.same })
  return { talk: await talkOf(tx, r), yes: wish?.first ?? false }
}

type Doing = { tx: Tx; r: Request; person: Person; body: Record<string, unknown>; set: (data: Partial<Request>) => Promise<void>; say: (from: "staff" | "note", words: string, mail?: "waiting") => Promise<unknown>; line: (words: string) => Promise<unknown> }
/** What staff do with a request. Each writes a line in the history, which never names the customer. */
const DO: Record<string, (x: Doing) => Promise<void>> = {
  answer: async ({ tx, r, person, body, set, say, line }) => {
    // What the customer wrote while this person was typing must not count as answered.
    if (body.seen !== (await messagesOf(tx, r.id)).at(-1)?.id) refuse("Something new came in while you were writing. It shows on this page now. Read it, and then send your answer.", 409)
    await say("staff", wordsIn(body.words), r.email ? "waiting" : undefined)
    const over = body.close === true
    await set({ state: over ? "closed" : "answered", waits: null, firstAnswer: r.firstAnswer ?? new Date(), closedAt: over ? new Date() : null, assigned: r.assigned ?? person.id })
    await line(`Answered request ${r.ref}${over ? " and closed it" : ""}`)
  },
  note: async ({ body, r, say, line }) => { await say("note", wordsIn(body.words)); await line(`Wrote a note at request ${r.ref}`) },
  close: async ({ r, set, line }) => { await set({ state: "closed", waits: null, closedAt: new Date() }); await line(`Closed request ${r.ref}`) },
  open: async ({ r, set, line }) => { await set({ state: "waiting", waits: new Date(), closedAt: null }); await line(`Opened request ${r.ref} again`) },
  urgent: async ({ r, body, set, line }) => { await set({ urgent: body.on === true }); await line(`${body.on === true ? "Marked" : "No longer marks"} request ${r.ref} as urgent`) },
  /** `to` is a colleague whom the dashboard has looked up, or null for nobody. */
  give: async ({ r, body, set, line }) => {
    if (body.to === null) { await set({ assigned: null }); await line(`Nobody has request ${r.ref} now`); return }
    const to = body.to as Partial<Person> | undefined
    if (!Number.isSafeInteger(to?.id) || typeof to?.name !== "string") refuse("This person doesn't answer customers in this shop.")
    await set({ assigned: to!.id! }); await line(`Gave request ${r.ref} to ${to!.name}`)
  },
  stage: async ({ r, body, set, line }) => {
    const to = STAGES.find((s) => s === body.to)
    if (r.kind !== "return" || !to) return refuse("Choose how far this return is.")
    // The first yes counts, for as long as it isn't taken back.
    const by = to === "agreed" ? WAYS_BACK.find((b) => b === body.by) : undefined
    await set({ stage: to, ...(to === "agreed" ? { agreedAt: r.agreedAt ?? new Date(), ...(by ? { wayBack: by } : {}) } : to === "asked" || to === "refused" ? { agreedAt: null, wayBack: null } : {}),
      // Now the customer has to hear it, so it waits for us until somebody has written to them.
      ...(["agreed", "refused", "refunded"].includes(to) && to !== r.stage ? { state: "waiting", waits: r.waits ?? new Date(), closedAt: null } : {}) })
    await line(`Set the return of request ${r.ref} to “${STAGE_WORDS[to]}”`)
  },
  back: async ({ r, body, set, line }) => {
    const by = WAYS_BACK.find((b) => b === body.by)
    if (r.kind !== "return" || !r.agreedAt || !by) return refuse("First agree to the return, then choose how the goods come back.")
    await set({ wayBack: by }); await line(`The goods of request ${r.ref} are ${by === "brought" ? "brought by the customer" : "collected by us"}`)
  },
  again: async ({ tx, r, body, line }) => {
    // Only what surely, or perhaps, did not go out. Pressed twice, it is one email.
    const m = (await messagesOf(tx, r.id)).find((x) => x.id === body.message)
    if (!m || !r.email || !["failed", "unsure"].includes((await mailsOf(tx, [m]))(m) ?? "") || (m.mail === "handed" && !(await mails.letGo(tx, keyOf(m))))) return refuse("This answer is not waiting to be sent again.", 409)
    await change(tx, "request_messages", m.id, { mail: "waiting" }); await line(`Sent an answer of request ${r.ref} again`)
  },
  /** The dashboard lets only the shop's owner do this. */
  remove: async ({ tx, r, line }) => { await mails.forget(tx, (await messagesOf(tx, r.id)).map(keyOf)); await tx.query("delete from service.requests where id = $1", [r.id]); await line(`Deleted request ${r.ref} with all its messages`) },
}

/** Questions, returns and prices for many pieces: from the shop's server, and for staff. Nothing here changes an order, takes goods back or pays money. */
@Injectable()
export class Requests {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Registry) private readonly registry: Registry) {}
  private in<T>(shop: string, work: (tx: Tx) => Promise<T>) { return this.registry.inShop(shop, "service", work) }

  /** One thing the shop's server says about a request. A request of another shop is no request at all. */
  ask(ask: AskRequest): Promise<Told> {
    const { shop } = ask
    return this.in(shop, async (tx) => {
      if (ask.do === "take" || ask.do === "mailed") return { talk: null, yes: await this.mailed(tx, shop, ask.message, ask.do === "take" ? "sending" : ask.sent ? "sent" : "failed", ask.by ?? null) }
      if (ask.do === "new") return begin(tx, shop, ask)
      if (ask.do === "back") { await tellBack(tx, shop, ask); return { talk: null, yes: true } }
      // In line with staff who answer at this moment. Leaving a wish stands in the wishes' line first, as everywhere.
      const at = await byRef(tx, shop, ask.ref)
      if (!at) return { talk: null }
      if (ask.do === "leave") await leave(tx, shop, at.id)
      if (ask.do === "rate") await change(tx, "requests", at.id, { helped: ask.helped })
      if (ask.do === "write") {
        await inLine(tx, talking(shop, ask.ref))
        const r = await byRef(tx, shop, ask.ref)
        if (r && !(await had(tx, shop, ask.same))) {
          if ((await messagesOf(tx, r.id)).length >= MOST_MESSAGES) refuse("This conversation is full", 429)
          await add(tx, "request_messages", { shop, requestId: r.id, from: "customer", words: ask.words, same: ask.same })
          // Whoever waits already keeps their place. What was closed opens again.
          await change(tx, "requests", r.id, { state: "waiting", waits: r.waits ?? new Date(), closedAt: null, ...(r.state === "closed" ? { helped: null } : {}) })
        }
      }
      const r = await byRef(tx, shop, ask.ref)
      return { talk: r ? await talkOf(tx, r) : null }
    })
  }
  /**
   * In one step of the database, so that of two servers only one hears yes. The one that took it leaves its mark (`by`) in
   * `same`. When it asks again, because our answer never reached it, it hears yes again, and what it says later counts only for its own try. When that try did arrive, an answer that staff meanwhile asked to send again is not sent a second time.
   */
  private async mailed(tx: Tx, shop: string, message: number, to: "sending" | "sent" | "failed", by: string | null) {
    const [set, mine] = to === "sending" ? [", same = $4::text", "(mail = 'waiting' or (mail = 'sending' and same = $4::text))"] : ["", "((mail = 'sending' and ($4::text is null or same = $4::text)) or ($1 = 'sent' and mail = 'waiting' and same = $4::text))"]
    return (await tx.query(`update service.request_messages set mail = $1, updated_at = now()${set} where id = $2 and shop = $3 and ${mine} returning id`, [to, message, shop, by])).length === 1
  }
  /** Answers that wait for the shop's server to email them, oldest first and only of shops whose answers aren't sent from here, and what customers wait for, of these shops. */
  mails(shops: string[]) {
    return this.db.as("service", async (tx) => ({ mails: await tx.query(`select m.id as message, m.shop, r.ref, r.email as to, r.name, r.lang, r.country, m.words from service.request_messages m join service.requests r on r.id = m.request_id
      where m.mail = 'waiting' and m.shop = any($1) and r.email is not null order by m.id limit 50`, [shops.filter((s) => !sentHere().includes(s))]), awaited: await awaited(tx, shops) }))
  }

  /** One page of a shop's requests: urgent ones first, then whoever has waited longest. No names here: those are on the request's own page. */
  list(shop: string, person: number, { view, find: sought, page }: { view: View; find?: string | undefined; page: number }) {
    const wanted = sought?.trim().replace(/^#/, "")
    const [fits, sort, more] = wanted ? ["(ref = $4 or \"order\" = $5 or email = $6 or phone = $5)", "updated_at desc", [wanted.toUpperCase().replace(/[\s-]/g, ""), wanted, wanted.toLowerCase()]]
      : view === "mine" ? ["assigned = $4 and state <> 'closed'", "updated_at desc", [person]] : view === "returns" ? [UNDER_WAY, `${BY_STAGE}, updated_at`, []]
        // Whoever only waits for something to come back asked nothing: they stand under "Asked for".
        : view === "answered" ? ["state = 'answered' and (kind <> 'wanted' or first_answer is not null)", "updated_at desc", []] : view === "closed" ? ["state = 'closed'", "updated_at desc", []] : ["state = 'waiting'", "urgent desc, waits", []]
    return this.in(shop, async (tx) => {
      const rows = await find(tx, "requests", `shop = $1 and ${fits} order by ${sort}, id limit $2 offset $3`, [shop, PAGE + 1, (page - 1) * PAGE, ...more])
      return { list: rows.slice(0, PAGE).map((r) => ({ ref: r.ref, kind: r.kind, topic: r.topic, state: r.state, stage: r.stage, urgent: r.urgent, order: r.order, product: r.productTitle, waits: r.waits, at: r.createdAt, assigned: r.assigned })), more: rows.length > PAGE }
    })
  }
  /**
   * What this person can go on with after `after`: in the list's own order, round and round, and without what a
   * colleague has. In the list of returns it is one whose goods are here.
   */
  next(shop: string, person: number, after: string, view: View) {
    return this.in(shop, async (tx) => {
      const look = async (fits: string, sort: string) => (await tx.query<{ ref: string }>(`select ref from service.requests where shop = $1 and (assigned is null or assigned = $2) and ${fits} order by ${sort}, id limit 500`, [shop, person])).map((r) => r.ref)
      const back = view === "returns" ? await look(`${UNDER_WAY} and (stage in ('arrived', 'refunded') or state = 'waiting')`, `${BY_STAGE}, updated_at`) : [], list = back.some((r) => r !== after) ? back : await look("state = 'waiting'", "urgent desc, waits"), at = list.indexOf(after)
      return { ref: [...list.slice(at + 1), ...list.slice(0, Math.max(at, 0))].find((r) => r !== after) ?? null }
    })
  }
  stands(shop: string, ref: string) { return this.in(shop, async (tx) => { const r = await byRef(tx, shop, ref); return { now: r ? { ref: r.ref, state: r.state } : null } }) }
  /** How the shop is doing: who waits now, and how the last 30 days went. `hours`: what the shop promises. */
  pulse(shop: string, hours: number | null) {
    return this.in(shop, async (tx) => ({ lost: await lost(tx, shop), ...(await tx.query(`select count(*) filter (where state = 'waiting')::int waiting, count(*) filter (where ${UNDER_WAY})::int returns,
      case when $2::float8 is null then null else count(*) filter (where waits < now() - make_interval(secs => $2 * 3600))::int end late,
      count(*) filter (where recent)::int answered, percentile_cont(0.5) within group (order by extract(epoch from first_answer - created_at)) filter (where recent)::float8 middle,
      count(*) filter (where recent and helped)::int yes, count(*) filter (where recent and helped is not null)::int rated
      from (select *, first_answer is not null and created_at > now() - interval '30 days' as recent from service.requests where shop = $1) r`, [shop, hours]))[0] }))
  }
  /** Everything about one request. The dashboard writes down who looked. */
  one(shop: string, ref: string) {
    return this.in(shop, async (tx) => {
      const r = await byRef(tx, shop, ref)
      if (!r) return { request: null }
      const mail = await mailsOf(tx, await messagesOf(tx, r.id)), [others] = await tx.query<{ n: number }>("select count(*)::int n from service.requests where shop = $1 and id <> $2 and (email = $3 or phone = $4)", [shop, r.id, r.email, r.phone]), [wish] = r.wantId === null ? [] : await find(tx, "wants", "id = $1", [r.wantId])
      return { request: { ...r, wish: wish ? { id: wish.id, step: wish.step } : null, others: others!.n,
        list: (await messagesOf(tx, r.id)).map((m) => ({ id: m.id, from: m.from, words: m.words, who: m.who, at: m.createdAt, mail: mail(m) })) } }
    })
  }
  act(shop: string, ref: string, person: Person, body: Record<string, unknown>) {
    const act = typeof body.do === "string" && Object.hasOwn(DO, body.do) ? DO[body.do]! : refuse("Nothing we can do came with this")
    return this.in(shop, async (tx) => {
      // One after the other for one request, so that two people can't both take the last word.
      await inLine(tx, talking(shop, ref))
      const r = await byRef(tx, shop, ref) ?? refuse("There is no such request in this shop.", 404)
      await act({ tx, r, person, body, set: (data) => change(tx, "requests", r.id, data), say: (from, words, mail) => add(tx, "request_messages", { shop, requestId: r.id, from, words, who: person.name, ...(mail ? { mail } : {}) }), line: (words) => note(tx, shop, person, "request", words) })
      return { done: true }
    })
  }
  /** For the shop's own copy of its data: the whole conversations, oldest first. */
  conversations(shop: string) {
    return this.in(shop, async (tx) => {
      const said = Map.groupBy(await find(tx, "request_messages", "shop = $1 order by id", [shop]), (m) => m.requestId)
      return (await find(tx, "requests", "shop = $1 order by id", [shop])).map((r) => ({ number: r.ref, kind: r.kind, about: r.topic, state: r.state, return: r.stage, agreed: r.agreedAt, goodsComeBack: r.wayBack, name: r.name, email: r.email, phone: r.phone, language: r.lang, country: r.country, product: r.productTitle, order: r.order,
        wanted: r.kind === "wanted" ? { missing: r.missing, pieces: r.quantity, for: r.buyer, place: r.place, neededBy: r.neededBy, asked: r.channel, told: r.told, noLongerNeeded: r.gone } : null, sent: r.createdAt, firstAnswer: r.firstAnswer, closed: r.closedAt, helped: r.helped, messages: (said.get(r.id) ?? []).map((m) => ({ from: m.from, who: m.who, at: m.createdAt, words: m.words })) }))
    })
  }
  history() { return this.db.as("service", history.waiting) }
  taken(ids: string[]) { return this.db.as("service", (tx) => history.taken(tx, ids)) }
}
