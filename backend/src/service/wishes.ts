import type { Tx } from "../platform/index.js"
import { type AskRequest, type Channel, OPEN_STEPS, type Talk, type Wanted } from "./shapes.js"
import { add, change, find, inLine, personOf, refuse, type Request, talking, wishes } from "./store.js"

/** Many more than a shop's staff could look at: beyond it somebody is filling the list on purpose. */
export const MOST_OPEN = 5000
export const isOpen = (step: string) => (OPEN_STEPS as readonly string[]).includes(step)
export const wantIn = async (tx: Tx, shop: string, id: number) => (await find(tx, "wants", "shop = $1 and id = $2", [shop, id]))[0]

/** Finds what a new request belongs to, or begins it, and gives what the request itself keeps. The caller stands in line for this shop's wishes. */
export async function attach(tx: Tx, shop: string, x: Wanted, channel: Channel, into?: number) {
  const had = into !== undefined ? await wantIn(tx, shop, into) : x.variant ? (await find(tx, "wants", "shop = $1 and key = $2", [shop, x.variant]))[0] : undefined
  if (into !== undefined && !had) refuse("This shop has no such wish.", 404)
  if (!had && (await tx.query<{ n: number }>("select count(*)::int n from service.wants where shop = $1 and step = any($2)", [shop, OPEN_STEPS]))[0]!.n >= MOST_OPEN) refuse("Too many wishes are open in this shop", 429)
  const want = had ?? await add(tx, "wants", { shop, key: x.variant ?? null, title: x.title, missing: x.missing, handle: x.handle, product: x.product, variant: x.variant, code: x.code, sku: x.sku, outside: x.outside })
  // Asked for before the shop said whose it is.
  if (had && into === undefined && x.outside && !had.outside) await change(tx, "wants", had.id, { outside: true })
  return { first: !had, keeps: { wantId: want.id, missing: x.missing, quantity: x.quantity, buyer: x.buyer, place: x.place, neededBy: x.by, channel, ...(x.quiet ? { state: "answered" as const, waits: null } : {}) } }
}
/** What the customer may see of it. */
export async function wantedOf(tx: Tx, r: Request): Promise<Talk["wanted"]> {
  const [w] = r.kind === "wanted" && r.wantId !== null ? await find(tx, "wants", "id = $1", [r.wantId]) : []
  return w ? { missing: r.missing!, quantity: r.quantity ?? 1, step: w.step, expected: w.expected, left: r.gone } : null
}
export async function leave(tx: Tx, shop: string, id: number) {
  await inLine(tx, wishes(shop))
  const [r] = await find(tx, "requests", "id = $1", [id])
  if (r?.kind === "wanted" && !r.gone) await change(tx, "requests", id, { gone: true, state: "closed", waits: null, closedAt: new Date() })
}
/**
 * What customers still wait for, once for each country, because a product can be back in one and not in the other.
 * After a year nobody remembers that they asked.
 */
export const awaited = (tx: Tx, shops: string[]) => tx.query(`select distinct w.id as want, w.shop, w.missing, r.country, w.product, w.variant, w.code from service.requests r join service.wants w on w.id = r.want_id
  where w.shop = any($1) and r.told is null and not r.gone and w.step <> 'declined' and (w.variant is not null or w.code is not null) and r.created_at > now() - interval '1 year' order by w.id limit 2000`, [shops])

/** Tells everybody of one country who waits, once. Whoever asked twice gets one email, and staff call those who gave only a number. */
export async function tellBack(tx: Tx, shop: string, ask: Extract<AskRequest, { do: "back" }>) {
  await inLine(tx, wishes(shop))
  const want = await wantIn(tx, shop, ask.want)
  if (!want || want.step === "declined") return
  const all = await find(tx, "requests", "want_id = $1 and told is null and not gone order by id", [want.id]), here = all.filter((r) => r.country === ask.country), told = new Set<string>()
  for (const r of here) {
    const again = told.has(personOf(r)); told.add(personOf(r))
    await inLine(tx, talking(shop, r.ref))
    const state = (await find(tx, "requests", "id = $1", [r.id]))[0]!.state
    if (!again) await add(tx, "request_messages", { shop, requestId: r.id, from: "staff", who: "Sent by itself", words: r.lang === "fr" ? ask.words.fr : ask.words.en, ...(r.email ? { mail: "waiting" } : {}) })
    // Somebody who only gave a number hears nothing by themselves. A question that waits still waits.
    const call = !r.email && !again
    if (call) await add(tx, "request_messages", { shop, requestId: r.id, from: "note", who: "The dashboard", words: "It is back. This customer gave no email address: call or write to them." })
    await change(tx, "requests", r.id, { told: new Date(), ...(call ? { state: "waiting", waits: r.waits ?? new Date() } : state === "waiting" ? {} : { state: "answered" }) })
  }
  if (here.length && here.length === all.length) await change(tx, "wants", want.id, { step: "here", key: null })
}
