import { getHeapStatistics } from "node:v8"

/**
 * Answers for everybody, kept in this process for a short while: product pages and lists, never a
 * basket, an order or a person. A kept answer is renewed while people still get the old one, and
 * is not used at all once it is older than `most`. Every key must name the shop.
 */
export type Life = { fresh: number; most: number }
const MINUTE = 60_000, ROOM = 20_000
export const LISTS: Life = { fresh: 5 * MINUTE, most: 60 * MINUTE }
/** Prices and stock on a page may be this old. The basket and the payment always ask Medusa. */
const seconds = Number(process.env.CATALOGUE_SECONDS || 30)
export const PRICES: Life = { fresh: seconds * 1000, most: seconds * 2000 }
/** A shop's products. Whoever has just approved the first goods of an empty shop looks for them now. */
export const GOODS = { ...LISTS, empty: PRICES }

/**
 * How much is kept, in products of a list: one with two or three choices takes 3.4 KB (docs/quality/LOAD-TESTS.md), one with 180 sizes as much as fifteen others, and a whole product with its
 * pictures and texts about four times that. Half of what this process may use for its own objects, because a renewed
 * list stands beside the old one for a while, and pages need room too.
 */
const WHOLE = 4
export const MOST = Math.floor(getHeapStatistics().heap_size_limit / 2 / 3_400)
const weigh = (value: unknown) => (Array.isArray(value) ? Math.max(1, value.length) + value.reduce<number>((n, x: { versions?: unknown[] } | null) => n + Math.floor((x?.versions?.length ?? 0) / 12), 0) : WHOLE)

type Kept = { at: number; value: unknown; weight: number; renewing: boolean }
const kept = new Map<string, Kept>(), first = new Map<string, Promise<unknown>>()
let held = 0

function drop(key: string) { held -= kept.get(key)?.weight ?? 0; kept.delete(key) }
function put(key: string, value: unknown) {
  const weight = weigh(value)
  drop(key)
  // The one that nobody asked for longest makes room. A list that is larger than everything allowed still stays, alone: without it, every page would read it again.
  while (kept.size && (kept.size >= ROOM || held + weight > MOST)) drop(kept.keys().next().value!)
  kept.set(key, { at: Date.now(), value, weight, renewing: false }); held += weight
}
function look(key: string, usual: Life & { empty?: Life }) {
  const had = kept.get(key)
  const life = usual.empty && Array.isArray(had?.value) && !had.value.length ? usual.empty : usual
  if (!had || Date.now() - had.at > life.most || life.most <= 0) return null
  // To the end of the line, which is dropped last.
  kept.delete(key); kept.set(key, had)
  return { had, old: Date.now() - had.at > life.fresh }
}
const failed = (key: string, error: unknown) => console.error(JSON.stringify({ event: "renew_failed", key, reason: String((error as Error).message) }))

/** `null` is not kept, so made-up addresses can't push the real ones out. */
export async function remember<T>(key: string, life: Life & { empty?: Life }, read: () => Promise<T>): Promise<T> {
  const store = (value: T) => { if (value !== null) put(key, value); else drop(key); return value }
  const found = look(key, life)
  if (found) {
    const { had, old } = found
    if (old && !had.renewing) {
      had.renewing = true
      read().then(store, (error) => { had.renewing = false; failed(key, error) })
    }
    return had.value as T
  }
  const reading = first.get(key) ?? read().then(store).finally(() => first.delete(key))
  first.set(key, reading)
  return reading as Promise<T>
}

/** The same for many things that are read together. Those that `read` doesn't find are left out. */
export async function rememberEach<T extends { id: string }>(prefix: string, life: Life, ids: string[], read: (ids: string[]) => Promise<T[]>): Promise<T[]> {
  const got = new Map<string, T>(), missing: string[] = [], renew: [string, Kept][] = []
  for (const id of ids) {
    const found = look(prefix + id, life)
    if (!found) { missing.push(id); continue }
    got.set(id, found.had.value as T)
    if (found.old && !found.had.renewing) { found.had.renewing = true; renew.push([id, found.had]) }
  }
  const ask = async (some: string[]) => {
    const list = await read(some)
    for (const id of some) { const x = list.find((y) => y.id === id); if (x) put(prefix + id, x); else drop(prefix + id) }
    return list
  }
  if (renew.length) ask(renew.map(([id]) => id)).catch((error) => { for (const [, had] of renew) had.renewing = false; failed(prefix, error) })
  if (missing.length) for (const x of await ask(missing)) got.set(x.id, x)
  return ids.flatMap((id) => got.get(id) ?? [])
}
