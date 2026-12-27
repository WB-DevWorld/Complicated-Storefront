import { APIError, type Payload, type PayloadRequest } from "payload"
import { Away, askBackend, backendOf, told } from "./backend"
import { inLine, note } from "./history"
import { atOnce } from "./together"

/**
 * What customers ask, kept by the back end (docs/architecture/BACK-END.md). requests.ts and wants.ts say who may see
 * and do what, know the shops and the staff, and write the history. With BACKEND_PARTS=service they then ask the back
 * end instead of this dashboard's own lists. Off until somebody sets it.
 */
const all = { overrideAccess: true, depth: 0 } as const
const looked: { at?: Promise<boolean> } = {}
const asked = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("service") && backendOf() !== null
/** Decided once for as long as this server runs, so that nothing a customer wrote is kept half here and half there. */
export function elsewhere(payload: Payload): Promise<boolean> {
  if (!asked()) return Promise.resolve(false)
  return looked.at ??= look(payload).catch((error) => { delete looked.at; throw error })
}
/** Nothing is moved by itself. So with requests of its own this dashboard goes on alone, and staff keep seeing all of them. */
async function look(payload: Payload) {
  const [requests, wants] = await Promise.all((["requests", "wants"] as const).map(async (collection) => (await payload.count({ collection, overrideAccess: true })).totalDocs))
  if (requests || wants) console.error(JSON.stringify({ event: "service_not_used", requests, wants, reason: "This dashboard holds requests of its own, so it goes on keeping them itself" }))
  return !requests && !wants
}

/** The back end can't be asked now. A page says so instead of showing nothing as if nobody had asked. */
export class NotReached extends APIError { constructor() { super(NOT_REACHED, 503, undefined, true) } }
export const NOT_REACHED = "What customers ask can't be reached right now. Try again in a few minutes, and look first whether your last change is there."
/** Asks for staff. What the back end refuses, they read in its own words. */
export async function askService<T>(what: string, body: object): Promise<T> {
  try { return await askBackend<T>(`service/${what}`, body) } catch (error) {
    if (!(error instanceof Away)) throw error
    if (error.words) throw new APIError(error.words, error.status, undefined, true)
    console.error(JSON.stringify({ event: "service_away", reason: told(error) }))
    throw new NotReached()
  }
}
/** The back end knows shops by their short name, which never changes once a shop was public. */
export const keyOf = async (payload: Payload, id: number) => (await payload.findByID({ ...all, collection: "shops", id, draft: true, select: { key: true } })).key
/** A change by staff, and right after it its line in the history. */
export async function changeThere<T = { done: true }>(req: PayloadRequest, shop: number, what: string, body: object): Promise<T> {
  const done = await askService<T>(what, { shop: await keyOf(req.payload, shop), person: { id: req.user!.id, name: req.user!.name }, ...body })
  // The change is made. Its line waits in the back end, and the next round brings it when it can't be written now.
  await takeHistory(req.payload).catch(late)
  return done
}

// ---- The history of what the back end did ----
type Line = { id: string; shop: string; staff: number | null; who: string | null; what: string; words: string; at: string }
const late = (error: unknown) => console.error(JSON.stringify({ event: "service_history_late", reason: told(error) }))
/** Writes the back end's lines into the history, each once: they are told to be taken only after they are written. */
export async function takeHistory(payload: Payload) {
  for (;;) {
    const ids = await atOnce(payload, async (req) => {
      const { lines } = await askBackend<{ lines: Line[] }>("service/history", {})
      if (!lines.length) return []
      const shops = new Map((await payload.find({ ...all, collection: "shops", draft: true, pagination: false, where: { key: { in: [...new Set(lines.map((l) => l.shop))] } }, select: { key: true }, req })).docs.map((s) => [s.key, s.id]))
      const people = new Set((await payload.find({ ...all, collection: "staff", pagination: false, where: { id: { in: [...new Set(lines.flatMap((l) => l.staff ?? []))] } }, select: { name: true }, req })).docs.map((p) => p.id))
      for (const l of lines) {
        const shop = shops.get(l.shop)
        if ((await payload.count({ collection: "history", overrideAccess: true, where: { and: [{ shop: shop === undefined ? { exists: false } : { equals: shop } }, { createdAt: { equals: l.at } }, { words: { equals: inLine(l.words) } }] }, req })).totalDocs) continue
        await note({ ...req, context: { ...req.context, actor: l.who === null ? undefined : { name: l.who, id: l.staff !== null && people.has(l.staff) ? l.staff : undefined } } } as unknown as PayloadRequest, { shop, what: l.what, words: l.words, at: l.at })
      }
      return lines.map((l) => l.id)
    }, undefined, "service history")
    if (ids.length) await askBackend("service/history/taken", { ids })
    if (ids.length < 200) return
  }
}
/** For lines that nobody's click brings: what ERPNext answered, and what couldn't be written at once. */
export function followService(ready: () => Promise<Payload>) {
  if (!asked()) return
  const seconds = Math.min(60, Number(process.env.ERPNEXT_SECONDS) || 60)
  const next = () => void setTimeout(async () => {
    try { const payload = await ready(); if (await elsewhere(payload)) await takeHistory(payload) } catch (error) { late(error) }
    next()
  }, seconds * 1000).unref()
  next()
}
