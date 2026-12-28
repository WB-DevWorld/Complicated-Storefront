import { randomUUID } from "node:crypto"
import { keepShown, sweepOwn } from "@/media/own"
import { type Card, changesAnswer, type ChangesAnswer, type ChangesAsk, type Kept, type One, shopsAnswer, type ShopsAnswer, type ShopsAsk, TOGETHER } from "@/settings/on-demand"
import { type Address, type Each, fromFile, hostsNow, live, type Storefront } from "./config"
import { originalId, previewId } from "./preview"
import { merge, say } from "./published"
import { openStore, type Store } from "./shared-cache"

/**
 * Loads each shop when somebody first needs it, instead of taking in all of them after every change
 * (SETTINGS_ON_DEMAND; without it nothing here runs). Every few seconds the server asks the dashboard which
 * shops changed. The answer is a short line for each: whose which address is, and nothing more. Whole records
 * come a few at a time and pass the same rules as ever (merge). Visitors of one shop never wait for another's.
 */
const EVERY = 15_000, PATIENCE = 5_000, PICTURES = 10_000
/** A record is asked for again after this long, whatever the dashboard says about changes. */
const OLD = 600_000
/** How many shops stay in memory. The one used longest ago makes room, but never one that was used this minute. */
const MOST = 1_000, MINUTE = 60_000
/** Questions for records that run at the same time, how long nobody asks after one got no answer, and how long a visitor waits when there is an older record. */
const LINES = 4, PAUSE = 5_000, HASTE = 1_500
/** Shops that changed but that nobody has opened here are taken too, so that staff read soon whether this server accepts them. Up to this many at once. */
const NEW = 40

/** Nobody can say now what this address is. That is not the same as "there is no shop here". */
export class Away extends Error {}
export type Asks = { changes: (ask: ChangesAsk) => Promise<ChangesAnswer>; shops: (ask: ShopsAsk) => Promise<ShopsAnswer> }

type Held = {
  /** What serves visitors. Missing while this server can't use the shop's record and never had a good one. */
  shop?: Storefront
  one: One; line: string
  /** When the dashboard was asked, and whether by this server itself. */
  asked: number; own: boolean
  used: number
  /** The newest record wasn't used. An older one may still serve, and must not make room. */
  bad: boolean
}
type Wanted = { done: () => void; fail: (error: unknown) => void }

export function loadEach({ asks, store, file, previewOrigin, now = Date.now, most = MOST, pictures = keepShown }: { asks: Asks; store: Store; file: Storefront[]; previewOrigin?: string; now?: () => number; most?: number; pictures?: (record: unknown) => Promise<void> }) {
  const cards = new Map<string, Card & { heard: number }>(), byNumber = new Map<number, string>(), byHost = new Map<string, Set<string>>(), hostsOf = new Map<string, string[]>()
  const held = new Map<string, Held>(), first = new Map<string, Promise<void>>(), wanted = new Map<string, Wanted[]>()
  const ours = new Map(file.map((s) => [s.id, s])), previewHost = previewOrigin && new URL(previewOrigin).host, server = randomUUID()
  const state = { line: "", mark: undefined as string | undefined, /** Whether the list of shops ever came, from anywhere. */ known: false, away: 0, running: 0, begun: false, told: false, listKept: 0 }
  live.published = new Set(); live.refused = {}

  // ---- Whose an address is ----
  const find = (id: string) => held.get(id)?.shop ?? ours.get(id)
  /** What serves now, or else what the dashboard says. A shop whose new record was refused stays where it was. */
  const placed = (id: string): Address | undefined => find(id) ?? cards.get(id)
  /** Every host name that has anything to do with a shop leads to it, so that nobody looks through all of them. */
  function place(id: string) {
    for (const h of hostsOf.get(id) ?? []) { const ids = byHost.get(h); ids?.delete(id); if (!ids?.size) byHost.delete(h) }
    const all = [...new Set([find(id), cards.get(id)].flatMap((a) => (a ? [...now_(a), ...a.formerHosts] : [])))]
    if (all.length) hostsOf.set(id, all); else hostsOf.delete(id)
    for (const h of all) byHost.set(h, (byHost.get(h) ?? new Set()).add(id))
  }
  const now_ = (a: Address) => { try { return hostsNow(a) } catch { return a.hosts } }
  const under = (a: Address, pathname: string) => pathname === a.publicPath || pathname.startsWith(a.publicPath + "/")

  // ---- Which records are still right ----
  /** Whether nothing can have changed since this answer: it was read after the last change we heard of, or asked for after we heard of it. */
  function current(id: string, x: { line: string; asked: number; one: One }, own: boolean) {
    const card = cards.get(id)
    return x.line === state.line && now() - x.asked < OLD && (!card || x.one.at > card.v || (own && x.asked >= card.heard))
  }

  // ---- Taking a record in ----
  const fileNow = (but?: string) => file.map((s) => (s.id === but ? s : find(s.id)!))
  function take(id: string, one: One, had: Storefront | undefined) {
    const real = originalId(id), draft = real !== id
    const { list, refused, published, unused } = merge(file, had && !draft ? [had] : ours.has(id) ? [ours.get(id)!] : [], { storefronts: draft ? [] : [one.record], drafts: draft ? [one.record] : [] }, previewOrigin, { file: fileNow(id), others: one.others, names: one.names })
    return { shop: list.find((s) => s.id === id), reason: refused[id], bad: draft ? Boolean(refused[id]) : unused.has(id), theirs: published.has(id) }
  }
  function drop(id: string) {
    held.delete(id); live.published!.delete(id); delete live.refused![id]; state.told = false
    place(id)
  }
  async function use(id: string, one: One, more: { line: string; asked: number; own: boolean }) {
    const before = held.get(id), draft = id !== originalId(id)
    // A slow answer never takes the place of a newer one.
    if (before && before.asked > more.asked) return
    if (one.same && before) {
      one = { ...before.one, at: one.at }
      // One that couldn't be used is tried once more: what stood in its way may be gone.
      if (!before.bad) { Object.assign(before, more, { one }); void store.keep(id, { line: more.line, asked: more.asked, one }); return }
    }
    if (one.record === null || one.record === undefined) { drop(id); void store.drop(id); return }
    const fetched = pictures(one.record).catch((error) => say("pictures_not_kept", { reason: (error as Error).message }))
    // The old record serves until the new one's pictures are here. A visitor who waits for the first one doesn't wait for them: each is fetched when the page asks for it.
    if (before?.shop) await Promise.race([fetched, new Promise((r) => setTimeout(r, PICTURES).unref())])
    let had = held.get(id)?.shop, taken = take(id, one, had)
    if (taken.bad && !had && !draft) {
      // A shop that this server let go of, or took before its last start, may still have a good record.
      const good = await store.last(id)
      if (good?.one.record && good.one.tag !== one.tag) { const older = take(id, good.one, undefined); if (!older.bad) { had = older.shop; taken = take(id, one, had) } }
    }
    if ((held.get(id)?.asked ?? 0) > more.asked) return
    held.delete(id)
    held.set(id, { shop: taken.shop, one, ...more, used: before?.used ?? now(), bad: taken.bad })
    if (taken.theirs) live.published!.add(id); else live.published!.delete(id)
    if (taken.reason) { live.refused![id] = taken.reason; say("settings_refused", { refused: { [id]: taken.reason } }) } else delete live.refused![id]
    state.told = false
    place(id)
    if (!taken.bad) void store.keep(id, { line: more.line, asked: more.asked, one })
    makeRoom()
  }
  function makeRoom() {
    if (held.size <= most) return
    for (const [id, h] of held) {
      if (held.size <= most) return
      // A shop of the file is asked about by every question for another. And nobody loses a page that is being made, unless memory itself is in danger.
      if (ours.has(id) || (h.bad && h.shop) || (now() - h.used < MINUTE && held.size < 2 * most)) continue
      drop(id)
    }
  }

  // ---- Asking the dashboard ----
  /** Puts a record on the list of what to ask for. Those who wait are served before what is only renewed, and everybody who wants the same shop gets the same answer. */
  function want(id: string, waits: boolean) {
    return new Promise<void>((done, fail) => {
      const had = wanted.get(id) ?? []
      wanted.delete(id)
      if (waits) { const rest = [...wanted]; wanted.clear(); wanted.set(id, [...had, { done, fail }]); for (const [k, v] of rest) wanted.set(k, v) } else wanted.set(id, [...had, { done, fail }])
      void Promise.resolve().then(run)
    })
  }
  const renew = (id: string) => { if (!wanted.has(id) && now() >= state.away) void want(id, false).catch(() => { /* said where it happened; the old one serves */ }) }
  function run() {
    while (state.running < LINES && wanted.size) { state.running++; void some().finally(() => { state.running--; run() }) }
  }
  async function some() {
    const list = [...wanted].slice(0, TOGETHER), asked = now(), ask: ShopsAsk = { shops: {}, drafts: {} }
    for (const [id] of list) { wanted.delete(id); const real = originalId(id); ask[real === id ? "shops" : "drafts"][real] = held.get(id)?.one.tag ?? "" }
    try {
      const { line, shops } = await asks.shops(ask), found = new Map(shops.map((x) => [x.draft ? previewId(x.id) : x.id, x]))
      for (const [id, waiting] of list) {
        const one = found.get(id)
        try {
          if (!one || one.failed || (one.same && !held.has(id))) throw new Away("The dashboard could not say how this shop is")
          await use(id, one, { line, asked, own: true })
          for (const w of waiting) w.done()
        } catch (error) { for (const w of waiting) w.fail(error) }
        // Between two records, whoever waits for a page gets a turn.
        await new Promise((r) => setImmediate(r))
      }
    } catch (error) {
      state.away = now() + PAUSE
      say("settings_unavailable", { reason: (error as Error).message.slice(0, 300) })
      for (const [, waiting] of list) for (const w of waiting) w.fail(error)
    }
  }

  // ---- One shop ----
  async function open(id: string) {
    const draft = id !== originalId(id), kept = draft ? null : await store.shared(id)
    if (kept && kept.one.id === id && current(id, kept, false)) await use(id, kept.one, { line: kept.line, asked: kept.asked, own: false })
    if (held.has(id)) return
    // As old as can be, so it is asked for again as soon as somebody answers.
    const older = async () => {
      const last = draft ? null : kept ?? await store.last(id), mine = ours.get(id), more = { line: "", asked: 0, own: false }
      if (last?.one.id === id && !held.has(id)) await use(id, last.one, more)
      if (!held.has(id) && mine) held.set(id, { shop: mine, one: { id, at: 0, tag: "", print: "", record: null, others: [], names: [] }, ...more, used: now(), bad: false })
      return held.has(id)
    }
    try {
      if (now() < state.away) throw new Away("The dashboard doesn't answer")
      const answer = want(id, true).then(() => true)
      answer.catch(() => {})
      if (!(await Promise.race([answer, new Promise<false>((r) => setTimeout(() => r(false), HASTE).unref())])) && !(await older())) await answer
    } catch (error) { if (!held.has(id) && !(await older())) throw new Away((error as Error).message) }
  }
  /** One that is in memory is there at once, and is renewed behind the page when it could be old. */
  async function load(id: string): Promise<Storefront | undefined> {
    const h = held.get(id)
    if (h) {
      h.used = now(); held.delete(id); held.set(id, h)
      if (!current(id, h, h.own) && cards.has(id) && now() - h.asked > PAUSE) renew(id)
      return h.shop
    }
    if (!cards.has(id) && id === originalId(id)) return ours.get(id)
    let opening = first.get(id)
    if (!opening) first.set(id, opening = open(id).finally(() => first.delete(id)))
    await opening
    return find(id)
  }
  async function at(host: string, pathname: string): Promise<Storefront[]> {
    const name = host.toLowerCase()
    if (previewHost && name === previewHost) {
      const id = /^\/([a-z0-9-]{1,100})(\/|$)/.exec(pathname)?.[1], draft = id && await load(previewId(id))
      return [...fileNow(), ...(draft ? [draft] : [])]
    }
    const ids = [...(byHost.get(name) ?? [])], uses = (a: Address | undefined) => Boolean(a) && now_(a!).includes(name)
    // A domain that any shop uses now is never an earlier one. The longest path wins.
    const fit = (hosts: (a: Address) => string[]) => ids.flatMap((id) => { const a = placed(id); return a && hosts(a).includes(name) && under(a, pathname) ? [{ id, path: a.publicPath }] : [] }).sort((a, b) => b.path.length - a.path.length)
    const here = fit((a) => a.hosts), mine = here.length || ids.some((id) => uses(placed(id))) ? here : fit((a) => a.formerHosts)
    if (!mine.length && !state.known) throw new Away("Nobody has said yet which shops there are")
    const found: Storefront[] = []
    for (const { id } of mine) {
      const s = await load(id)
      if (s) found.push(s)
      if (s && under(s, pathname) && [...s.hosts, ...s.formerHosts].includes(name)) break
    }
    return [...fileNow().filter((s) => !found.some((f) => f.id === s.id)), ...found]
  }

  // ---- What changed ----
  function learn(a: Pick<ChangesAnswer, "line" | "whole" | "shops" | "gone">) {
    const changed = new Set<string>(), hosts = new Set<string>(), left = new Set(a.whole ? cards.keys() : [])
    const forget = (id: string) => { const card = cards.get(id); if (card) byNumber.delete(card.shop); for (const h of hostsOf.get(id) ?? []) hosts.add(h); cards.delete(id); if (held.has(id)) { drop(id); void store.drop(id) } else place(id) }
    for (const card of a.shops) {
      const id = card.id, before = cards.get(id), was = byNumber.get(card.shop)
      if (was && was !== id) forget(was)
      left.delete(id)
      // The dashboard may name a change twice. Only a new one makes what we have old.
      const news = !before || a.whole || before.v !== card.v
      cards.set(id, { ...card, heard: news ? now() : before.heard }); byNumber.set(card.shop, id)
      if (news) { changed.add(id); for (const h of hostsOf.get(id) ?? []) hosts.add(h); place(id); for (const h of hostsOf.get(id) ?? []) hosts.add(h) }
    }
    for (const n of a.gone) { const id = byNumber.get(n); if (id) { changed.add(id); forget(id) } }
    for (const id of left) { changed.add(id); forget(id) }
    state.line = a.line; state.known = true
    // An address that came to one shop or left it can matter to the others there.
    for (const h of hosts) for (const id of byHost.get(h) ?? []) changed.add(id)
    return changed
  }
  async function round() {
    const holds = state.told ? undefined : Object.fromEntries([...held].filter(([id]) => id === originalId(id)).map(([id, h]) => [id, h.one.print]))
    if (holds) state.told = true
    let answer: ChangesAnswer
    try {
      answer = await asks.changes({ server, ...(state.mark ? { since: state.mark } : {}), ...(holds ? { holds } : {}), refused: Object.fromEntries(Object.entries(live.refused ?? {}).map(([id, why]) => [id, why.slice(0, 700)])) })
    } catch (error) { if (holds) state.told = false; say("settings_unavailable", { reason: (error as Error).message.slice(0, 300) }); return false }
    state.away = 0; state.mark = answer.mark; live.from = "dashboard"; live.dashboard = answer.dashboard
    if (answer.tell) state.told = false
    const fresh = !state.known || answer.whole, changed = learn(answer)
    const waiting = answer.whole ? [] : [...changed].filter((id) => cards.has(id) && !held.has(id)).slice(0, NEW)
    // One that couldn't be used may fit now, because what stood in its way was in another shop.
    const again = changed.size ? [...held].filter(([id, h]) => h.bad && cards.has(id)).map(([id]) => id) : []
    for (const id of new Set([...[...changed].filter((id) => held.has(id)), ...waiting, ...(state.begun ? file.map((s) => s.id).filter((id) => cards.has(id) && !held.has(id)) : []), ...answer.look.filter((id) => cards.has(id)), ...again])) { const h = held.get(id); if (h) h.asked = Math.min(h.asked, 1); renew(id) }
    if ((fresh || changed.size) && now() - state.listKept > MINUTE) { state.listKept = now(); void store.keepList({ line: state.line, shops: [...cards.values()] }) }
    return answer.tell && held.size > 0 ? "tell" : true
  }

  for (const s of file) place(s.id)
  const each: Each = {
    at, load, find,
    held: () => [...fileNow(), ...[...held].flatMap(([id, h]) => (h.shop && !ours.has(id) ? [h.shop] : []))],
    known: () => [...cards.values()],
  }
  /** Before the first visitor: which shops there are, and those of this server's own file as the dashboard has them. */
  async function start() {
    if (!(await round())) {
      const list = changesAnswer.pick({ line: true, shops: true }).safeParse(await store.readList())
      if (list.success) { learn({ ...list.data, whole: true, gone: [] }); live.from = "copy" }
      state.away = now() + PAUSE
    }
    await Promise.allSettled(file.filter((s) => cards.has(s.id)).map((s) => load(s.id)))
    state.begun = true
  }
  /** As it is now, for somebody who looks at a draft. Two seconds at most: a slow dashboard gives them the one from before. */
  const refresh = (id: string) => Promise.race([want(previewId(originalId(id)), true).catch(() => {}), new Promise((r) => setTimeout(r, 2000).unref())])
  return { each, start, round, refresh }
}

/** What the dashboard is asked, over the network. */
export function asksOf(url: string, key: string): Asks {
  const ask = async (path: string, body: object): Promise<unknown> => {
    const answer = await fetch(new URL(path, url), { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE), headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
    if (!answer.ok) throw new Error(`the dashboard answered ${answer.status}`)
    return answer.json()
  }
  const origin = (text: string | undefined) => { try { return text ? new URL(text).origin : undefined } catch { return undefined } }
  return { changes: async (body) => { const a = changesAnswer.parse(await ask("/published/changes", body)); return { ...a, dashboard: origin(a.dashboard) } }, shops: async (body) => shopsAnswer.parse(await ask("/published/shops", body)) }
}

export async function followEach(url: string, key: string) {
  const store = openStore({ key, cache: process.env.SETTINGS_CACHE_URL, copy: process.env.SETTINGS_COPY })
  const { each, start, round, refresh } = loadEach({ asks: asksOf(url, key), store, file: fromFile(), previewOrigin: process.env.PREVIEW_ORIGIN })
  live.each = each; live.refresh = refresh
  await start()
  // A dashboard that was started again hears at once what this server has.
  const next = () => void setTimeout(() => void round().then((x) => (x === "tell" ? round() : x)).finally(next), EVERY).unref()
  next()
  setInterval(() => void sweepOwn().catch(() => {}), 86_400_000).unref()
}
