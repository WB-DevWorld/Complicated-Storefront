import type { Storefront } from "@/lib/config"
import { originalId } from "@/lib/preview"
import { type Sold, soldSchema } from "@/settings/measure"

/**
 * How many pieces of each product were ordered, added up by the dashboard over the days staff chose.
 * Held in memory, so a page never waits for it. Without an answer the last one stays, and without any
 * nothing shows: no number is ever made up.
 */
const EVERY = 60_000, PATIENCE = 5_000
type Kept = { sold: Sold["shops"]; said?: string }
const kept: Kept = ((globalThis as { __sold?: Kept }).__sold ??= { sold: {} })

export function soldOf(shop: Storefront, product: string) {
  const all = kept.sold[originalId(shop.id)]
  return all && Object.hasOwn(all, product) ? all[product]! : 0
}
/** The products of which most pieces were sold, the first one first, from the number staff show. */
export function mostSold(shop: Storefront, most: number): string[] {
  const least = shop.signals.sold?.least, all = kept.sold[originalId(shop.id)]
  return least && all ? Object.entries(all).filter(([, n]) => n >= least).sort((a, b) => b[1] - a[1]).slice(0, most).map(([id]) => id) : []
}
export async function askSold() {
  const url = process.env.SETTINGS_URL, key = process.env.SETTINGS_KEY
  if (!url || !key) return
  try {
    const answer = await fetch(new URL("/sold", url), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE), headers: { authorization: `Bearer ${key}` } })
    if (!answer.ok) throw new Error(`the dashboard answered ${answer.status}`)
    kept.sold = soldSchema.parse(await answer.json()).shops
    kept.said = undefined
  } catch (error) {
    const reason = (error as Error).message.slice(0, 300)
    if (reason !== kept.said) console.error(JSON.stringify({ event: "sold_unavailable", reason }))
    kept.said = reason
  }
}
export function followSold() {
  if (!process.env.SETTINGS_URL || !process.env.SETTINGS_KEY) return
  const next = () => void askSold().finally(() => setTimeout(next, EVERY).unref())
  next()
}
