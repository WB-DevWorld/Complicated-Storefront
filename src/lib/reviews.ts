import { readFile, rename, writeFile } from "node:fs/promises"
import { hostname } from "node:os"
import type { Storefront } from "./config"
import { originalId } from "./preview"
import { type Ask, answerSchema, type Own, type Review, shownSchema } from "@/settings/reviews"

/**
 * What customers said about the products they bought. The dashboard keeps the reviews, and staff
 * approve them there. The shop holds the approved ones in memory, so a page never waits for them,
 * and keeps the last ones when the dashboard is away. No review, no stars: nothing is made up.
 */
const EVERY = 15_000, PATIENCE = 5_000
export type Rating = { average: number; count: number; list: Review[] }
type Shown = Map<string, Map<string, Rating>>
// On globalThis, because Next.js bundles the start of the server and the pages apart.
type Kept = { shown: Shown; tag?: string; said?: string }
const kept: Kept = ((globalThis as { __reviews?: Kept }).__reviews ??= { shown: new Map() })

export function sorted(raw: unknown): Shown {
  const { shops } = shownSchema.parse(raw)
  return new Map(Object.entries(shops).map(([shop, all]) => {
    const products = new Map<string, Rating>()
    for (const r of all) { const had = products.get(r.product); if (had) had.list.push(r); else products.set(r.product, { average: 0, count: 0, list: [r] }) }
    for (const x of products.values()) { x.count = x.list.length; x.average = Math.round((x.list.reduce((n, r) => n + r.stars, 0) / x.count) * 10) / 10 }
    return [shop, products]
  }))
}
export const ratingOf = (shop: Storefront, product: string): Rating | null => (shop.reviews && kept.shown.get(originalId(shop.id))?.get(product)) || null
/** All reviews of the shop together. */
export function ratedShop(shop: Storefront): { average: number; count: number } | null {
  const all = shop.reviews ? [...(kept.shown.get(originalId(shop.id))?.values() ?? [])].flatMap((x) => x.list) : []
  return all.length ? { count: all.length, average: Math.round((all.reduce((n, r) => n + r.stars, 0) / all.length) * 10) / 10 } : null
}

const settings = () => ({ url: process.env.SETTINGS_URL, key: process.env.SETTINGS_KEY })
/** Whether customers can write one here. A draft on the preview address only shows them. */
export const mayWrite = (shop: Storefront) => shop.reviews && !shop.preview && Boolean(settings().url && settings().key)

function call(init: { method?: string; body?: string; headers?: Record<string, string> }) {
  const { url, key } = settings()
  if (!url || !key) throw new Error("This server has no dashboard for reviews")
  return fetch(new URL("/reviews", url), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE), ...init, headers: { authorization: `Bearer ${key}`, ...init.headers } })
}
/** Finds, saves or removes one person's review. Anything but a clear answer is an error, so nobody is thanked for a review that was lost. */
export async function askReviews(ask: Ask): Promise<Own | null> {
  const answer = await call({ method: "POST", body: JSON.stringify(ask), headers: { "content-type": "application/json" } })
  if (!answer.ok) throw new Error(`The dashboard answered ${answer.status}`)
  return answerSchema.parse(await answer.json()).own
}

const say = (reason: string | undefined) => { if (reason && reason !== kept.said) console.error(JSON.stringify({ event: "reviews_unavailable", reason })); kept.said = reason }
async function round(copy: string | undefined) {
  try {
    const answer = await call({ headers: kept.tag ? { "if-none-match": kept.tag } : {} })
    if (answer.status === 304) return say(undefined)
    if (!answer.ok) throw new Error(`the dashboard answered ${answer.status}`)
    const body: unknown = await answer.json()
    kept.shown = sorted(body)
    kept.tag = answer.headers.get("etag") ?? undefined
    say(undefined)
    if (copy) { const mine = `${copy}.${hostname()}.new`; await writeFile(/*turbopackIgnore: true*/ mine, JSON.stringify(body)); await rename(/*turbopackIgnore: true*/ mine, copy) }
  } catch (error) { say((error as Error).message.slice(0, 300)) }
}
export async function followReviews() {
  const { url, key } = settings(), copy = process.env.SETTINGS_COPY && `${process.env.SETTINGS_COPY}.reviews`
  if (!url || !key) return
  if (copy) try { kept.shown = sorted(JSON.parse(await readFile(/*turbopackIgnore: true*/ copy, "utf8"))) } catch { /* no copy yet */ }
  const next = () => void setTimeout(() => void round(copy).finally(next), EVERY).unref()
  await round(copy)
  next()
}
