import { randomUUID } from "node:crypto"
import { headers } from "next/headers"
import type { Storefront } from "@/lib/config"
import { productId, type Row, type Source, type Step, type Totals, totalsSchema } from "@/settings/measure"
import { cameFrom, isPerson, sourceOf, wordsOf } from "./visitor"

/**
 * Counts in memory and sends the numbers to the dashboard every few seconds. Off unless the shop's
 * record says `measure` and this server has a dashboard. Nothing here may slow or break a page.
 */
const EVERY = 15_000, PATIENCE = 5_000, BASKETS = 20_000, WORDS = 200, ROWS = 2000
type State = { rows: Map<string, Row>; sending?: Totals; baskets: Map<string, Set<Step | "pieces">>; said?: string }
// On globalThis, because Next.js bundles the proxy, the start of the server and the pages apart.
const state: State = ((globalThis as { __tally?: State }).__tally ??= { rows: new Map(), baskets: new Map() })
type Where = { shop: Storefront; country: string | null }

const settings = () => ({ url: process.env.SETTINGS_URL, key: process.env.SETTINGS_KEY })
const reports = (shop: Storefront) => !shop.preview && Boolean(settings().url && settings().key)
export const measures = (shop: Storefront) => shop.measure && reports(shop)

function rowOf({ shop, country }: Where) {
  const day = new Date().toISOString().slice(0, 10), key = `${shop.id}|${day}|${country}`
  const row = state.rows.get(key) ?? { shop: shop.id, day, country, steps: {}, sources: {}, emptyFor: {} }
  state.rows.set(key, row)
  return row
}
function add(w: Where, step: Step) {
  const row = rowOf(w)
  row.steps[step] = (row.steps[step] ?? 0) + 1
  return row
}

export function countVisit(w: Where, source: Source) {
  const { sources } = add(w, "visit")
  sources[source] = (sources[source] ?? 0) + 1
}
/** A product's page. Choosing a size there asks for the page again, and is not another look. */
export async function countProduct(w: Where, here: string) {
  if (!measures(w.shop)) return
  const h = await headers()
  const from = cameFrom(h)
  if (!isPerson(h) || from?.pathname === here) return
  add(w, "product")
  // Only a text that is there: anybody can write another name into a request.
  const base = here.slice(0, here.indexOf("/products/")), text = from?.pathname.startsWith(`${base}/`) ? from.pathname.slice(base.length + 1) : ""
  const [kind, name] = text.split("/")
  if ((kind === "articles" || kind === "pages") && w.shop.content[kind].some((x) => `${kind}/${x.name}` === text) && name) more(w, "led", text)
}
function more(w: Where, what: "reads" | "landed" | "led", name: string) {
  const row = rowOf(w), all: Record<string, number> = (row[what] ??= {})
  all[name] = (Object.hasOwn(all, name) ? all[name]! : 0) + 1
}
/** One of the shop's own texts, with what brought the reader when the visit began here. `tail` is its address after the language. */
export async function countRead(w: Where & { path: string }, tail: string, asked: Record<string, string | string[] | undefined>) {
  if (!measures(w.shop)) return
  const h = await headers()
  if (!isPerson(h) || cameFrom(h)?.pathname === w.path + tail) return
  const name = tail.slice(1), source = sourceOf(w.shop, new URLSearchParams(Object.entries(asked).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))), h)
  more(w, "reads", name)
  if (source) more(w, "landed", `${source} ${name}`)
}
/** A search that opened the list. Its filters, order and pages are the same search. */
export async function countSearch(w: Where, here: string, q: string, found: number) {
  if (!measures(w.shop)) return
  const h = await headers(), from = cameFrom(h)
  if (!isPerson(h) || (from?.pathname === here && from.searchParams.get("q")?.trim() === q)) return
  add(w, "search")
  if (found) return
  const { emptyFor } = add(w, "empty"), words = wordsOf(q)
  if (!words) return
  const had = Object.hasOwn(emptyFor, words) ? emptyFor[words]! : 0
  if (had || Object.keys(emptyFor).length < WORDS) emptyFor[words] = had + 1
}

/** A step of a basket, once for each basket. Which baskets took it is known in this memory only, and never sent. */
export function countBasket(w: Where, step: Step, basket: string) {
  if (measures(w.shop) && firstTime(basket, step)) add(w, step)
}
function firstTime(basket: string, step: Step | "pieces") {
  const had = state.baskets.get(basket) ?? new Set()
  if (had.has(step)) return false
  // The one seen first makes room.
  if (!state.baskets.has(basket) && state.baskets.size >= BASKETS) state.baskets.delete(state.baskets.keys().next().value!)
  state.baskets.set(basket, had.add(step))
  return true
}
/** The pieces of a new order, for "sold" on the product pages. Once for each order, and only products and numbers. */
export function countPieces(w: Where, basket: string, items: { product_id?: string | null; quantity: number }[] = []) {
  if (!(measures(w.shop) || (w.shop.signals.sold && reports(w.shop))) || !firstTime(basket, "pieces")) return
  for (const { product_id: id, quantity } of items) {
    if (!productId.safeParse(id).success || !Number.isSafeInteger(quantity) || quantity < 1) continue
    const row = rowOf(w), sold = (row.sold ??= {})
    sold[id!] = (Object.hasOwn(sold, id!) ? sold[id!]! : 0) + quantity
  }
}
/** The customer goes on with a copy of a basket. Its steps were counted. */
export function sameBasket(old: string, copy: string) {
  const had = state.baskets.get(old)
  if (had) state.baskets.set(copy, new Set(had))
}

/** Takes what was counted so far. A batch stays the same until the dashboard has it, so that no answer never counts twice. */
export function take() {
  if (!state.sending && state.rows.size) {
    const rows = [...state.rows].slice(0, ROWS)
    for (const [key] of rows) state.rows.delete(key)
    state.sending = { batch: randomUUID(), totals: rows.map(([, row]) => row) }
  }
  return state.sending
}
const say = (event: string, reason: string) => { if (reason !== state.said) console.error(JSON.stringify({ event, reason })); state.said = reason }
export async function send() {
  const { url, key } = settings(), batch = take()
  if (!url || !key || !batch) return
  try {
    const answer = await fetch(new URL("/totals", url), { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE), headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(totalsSchema.parse(batch)) })
    // It will never fit, and must not hold back those after it.
    if (answer.status === 400) say("totals_refused", "the dashboard refused a batch")
    else if (!answer.ok) throw new Error(`the dashboard answered ${answer.status}`)
    else state.said = undefined
    state.sending = undefined
  } catch (error) { say("totals_not_sent", (error as Error).message.slice(0, 300)) }
}
export function followTotals() {
  if (!settings().url || !settings().key) return
  const next = () => void setTimeout(() => void send().finally(next), EVERY).unref()
  next()
}
