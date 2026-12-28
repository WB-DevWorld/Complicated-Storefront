import { sql } from "@payloadcms/db-postgres"
import { APIError, type CollectionSlug, type Payload, type PayloadRequest } from "payload"
import { Away, askBackend, backendOf, told, type Who } from "./backend"
import { inLine, note } from "./history"
import { atOnce } from "./together"

type Db = { execute: (query: unknown) => Promise<{ rows: Record<string, unknown>[] }> }
const db = (payload: Payload) => (payload.db as unknown as { drizzle: Db }).drizzle

/**
 * One part of the work that the back end can keep instead of this dashboard's own lists (docs/architecture/BACK-END.md).
 * It does so when BACKEND_PARTS names it. This dashboard goes on deciding who may see and do what, knows the shops and
 * the staff, and keeps the history. Off until somebody sets it. What this dashboard holds already moves there once, if
 * BACKEND_PARTS names `move` too.
 */
const all = { overrideAccess: true, depth: 0 } as const

/** The back end can't be asked now. A page says so instead of showing nothing as if there was nothing. */
export class NotReached extends APIError { constructor(words: string) { super(words, 503, undefined, true) } }
/** The back end knows shops by their short name, which never changes once a shop was public. */
export const keyOf = async (payload: Payload, id: number) => (await payload.findByID({ ...all, collection: "shops", id, draft: true, select: { key: true } })).key

type Line = { id: string; shop: string; staff: number | null; who: string | null; what: string; words: string; at: string }
/** One of this dashboard's lists: `from` its table here, `to` the one there, and what is called or kept differently there. Each after those it points to. */
type Own = { collection: CollectionSlug; from: string; to: string; as?: string }
const BATCH = 200, NUMBER = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
/** `own`: this dashboard's lists of it. `away`: what staff read when the back end doesn't answer. `also`: another word of BACKEND_PARTS whose lines stand in the same history there. */
export function partOf(name: string, { own, away, seconds = () => 60, also }: { own: Own[]; away: string; seconds?: () => number; also?: string }) {
  const looked: { at?: Promise<boolean> } = {}, late = (error: unknown) => console.error(JSON.stringify({ event: `${name}_history_late`, reason: told(error) }))
  const named = (word: string) => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes(word), asked = () => named(name) && backendOf() !== null
  /** Decided once for as long as this server runs, so that nothing is kept half here and half there. */
  function elsewhere(payload: Payload): Promise<boolean> {
    if (!asked()) return Promise.resolve(false)
    return looked.at ??= look(payload).catch((error) => { delete looked.at; throw error })
  }
  /** With lines of its own that were not moved, this dashboard goes on alone, and staff keep seeing all of them. */
  async function look(payload: Payload) {
    const held = Object.fromEntries(await Promise.all(own.map(async ({ collection }) => [collection, (await payload.count({ collection, overrideAccess: true })).totalDocs] as const)))
    if (Object.values(held).every((n) => !n)) return true
    try { if (named("move") ? await move(payload) : (await askBackend<{ done: boolean }>(`${name}/carry`, { do: "ask", print: await print(payload) })).done) return true } catch (error) {
      // Refused: a person has to look at it, and until then nothing is hidden. No answer: nobody can tell which list is the right one.
      if (!(error instanceof Away && error.words)) { console.error(JSON.stringify({ event: `${name}_away`, reason: told(error) })); throw new NotReached(away) }
      console.error(JSON.stringify({ event: `${name}_not_moved`, reason: error.words }))
    }
    console.error(JSON.stringify({ event: `${name}_not_used`, ...held, reason: `This dashboard holds ${own.map((o) => o.collection).join(" or ")} of its own, so it goes on keeping them itself` }))
    return false
  }
  /** Of this dashboard's lists. As long as it stays the same, nothing was written here since the move. */
  const print = async (payload: Payload) => (await Promise.all(own.map(async ({ from }) => { const { n, last, at } = (await db(payload).execute(sql.raw(`select count(*) n, max(id) last, (extract(epoch from max(updated_at)) * 1000)::bigint::text at from "${from}"`))).rows[0]!; return `${from} ${n} ${last ?? 0} ${at ?? ""}` }))).join("; ")
  /** Copies every line there, with its number. Those here stay as they are, unused, until the old code goes. */
  async function move(payload: Payload) {
    const now = await print(payload), say = (body: object) => askBackend<{ done: boolean }>(`${name}/carry`, { print: now, ...body }, 20_000), counts: Record<string, number> = {}
    if ((await say({ do: "begin" })).done) return true
    const keys = new Map((await payload.find({ ...all, collection: "shops", draft: true, pagination: false, select: { key: true } })).docs.map((s) => [Number(s.id), s.key]))
    for (const { from, to, as } of own) {
      counts[to] = 0
      for (let last = 0; ;) {
        const { rows } = await db(payload).execute(sql.raw(`select t.id, t.shop_id shop, to_jsonb(t)${as ? ` || jsonb_build_object(${as})` : ""} as line from "${from}" t where t.id > ${last} order by t.id limit ${BATCH}`))
        if (!rows.length) break
        await say({ do: "rows", table: to, rows: rows.map((r) => ({ ...(r.line as object), shop: keys.get(Number(r.shop)) })) })
        counts[to] += rows.length; last = Number(rows.at(-1)!.id)
      }
    }
    // Something was written here meanwhile, which nothing should do. The next try begins anew.
    if (await print(payload) !== now) throw new Error("The lists changed during the move")
    await say({ do: "done", counts })
    console.log(JSON.stringify({ event: `${name}_moved`, ...counts }))
    return true
  }
  /** Asks for staff. What the back end refuses, they read in its own words. */
  async function ask<T>(what: string, body: object, patience?: number, /** Whose rights the back end looks at. */ who?: Who): Promise<T> {
    try { return await askBackend<T>(`${name}/${what}`, body, patience, who) } catch (error) {
      if (!(error instanceof Away)) throw error
      if (error.words) throw new APIError(error.words, error.status, undefined, true)
      console.error(JSON.stringify({ event: `${name}_away`, reason: told(error) }))
      throw new NotReached(away)
    }
  }
  /** A change by staff, and right after it its line in the history. */
  async function change<T = { done: true }>(req: PayloadRequest, shop: number, what: string, body: object): Promise<T> {
    const done = await ask<T>(what, { shop: await keyOf(req.payload, shop), person: { id: req.user!.id, name: req.user!.name }, ...body })
    // The change is made. Its line waits in the back end, and the next round brings it when it can't be written now.
    await takeHistory(req.payload).catch(late)
    return done
  }
  /** Writes the back end's lines into the history, each once: they are told to be taken only after they are written. */
  async function takeHistory(payload: Payload) {
    for (;;) {
      const ids = await atOnce(payload, async (req) => {
        const { lines } = await askBackend<{ lines: Line[] }>(`${name}/history`, {})
        if (!lines.length) return []
        const shops = new Map((await payload.find({ ...all, collection: "shops", draft: true, pagination: false, where: { key: { in: [...new Set(lines.map((l) => l.shop))] } }, select: { key: true }, req })).docs.map((s) => [s.key, s.id]))
        const people = new Set((await payload.find({ ...all, collection: "staff", pagination: false, where: { id: { in: [...new Set(lines.flatMap((l) => l.staff ?? []))] } }, select: { name: true }, req })).docs.map((p) => p.id))
        // Somebody whom the back end knows only by AccessLobby's number.
        const numbers = new Map((await payload.find({ ...all, collection: "staff", pagination: false, where: { person: { in: [...new Set(lines.flatMap((l) => (l.staff === null && l.who && NUMBER.test(l.who) ? l.who : [])))] } }, select: { name: true, person: true }, req })).docs.map((p) => [p.person, p]))
        for (const l of lines) {
          const shop = shops.get(l.shop), known = l.who ? numbers.get(l.who) : undefined
          if ((await payload.count({ collection: "history", overrideAccess: true, where: { and: [{ shop: shop === undefined ? { exists: false } : { equals: shop } }, { createdAt: { equals: l.at } }, { words: { equals: inLine(l.words) } }] }, req })).totalDocs) continue
          await note({ ...req, context: { ...req.context, actor: l.who === null ? undefined : known ? { name: known.name, id: known.id } : { name: NUMBER.test(l.who) ? "Somebody" : l.who, id: l.staff !== null && people.has(l.staff) ? l.staff : undefined } } } as unknown as PayloadRequest, { shop, what: l.what, words: l.words, at: l.at })
        }
        return lines.map((l) => l.id)
      }, undefined, `${name} history`)
      if (ids.length) await askBackend(`${name}/history/taken`, { ids })
      if (ids.length < 200) return
    }
  }
  /** For lines that nobody's click brings, and for what couldn't be written at once. */
  function follow(ready: () => Promise<Payload>) {
    const more = also !== undefined && named(also) && backendOf() !== null
    if (!asked() && !more) return
    const next = () => void setTimeout(async () => {
      try { const payload = await ready(); if (more || await elsewhere(payload)) await takeHistory(payload) } catch (error) { late(error) }
      next()
    }, seconds() * 1000).unref()
    next()
  }
  /** Right after a change that went there another way. What fails now, the next round brings. */
  const fetchNow = (payload: Payload) => takeHistory(payload).catch(late)
  return { /** Switched on. Enough for a part without lists of its own. */ asked, elsewhere, ask, change, follow, fetchNow }
}
