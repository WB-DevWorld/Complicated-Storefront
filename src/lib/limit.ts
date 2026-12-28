const REMEMBER = 50_000

/** Counts what each key did since its first time, in this copy of the shop, and starts again after `window` milliseconds. A limit for visitors uses `togetherAtMost` (shared-count.ts). */
export function atMost(window: number) {
  const seen = new Map<string, { since: number; count: number }>()
  const count = (key: string, most: number, now = Date.now()) => {
    const had = seen.get(key)
    if (had && now - had.since < window) return ++had.count <= most
    if (seen.size >= REMEMBER) for (const [k, v] of seen) if (now - v.since >= window || seen.size >= REMEMBER) seen.delete(k)
    seen.set(key, { since: now, count: 1 })
    return true
  }
  /** Takes one back, for something that turned out not to count. */
  const undo = (key: string) => { const had = seen.get(key); if (had && had.count > 0) had.count-- }
  return Object.assign(count, { undo })
}

/** Pages that search the whole shop. How many of each one address may ask for: visitor-limits.ts. */
export type Read = "search" | "suggest" | "quick-order"

/** Which of them an address inside the app is, when it asks for work: the empty search page and form cost nothing. */
export function costly(path: string, asked: URLSearchParams): Read | null {
  try { path = decodeURIComponent(path) } catch { return null }
  const page = /^\/s\/[^/]+\/[a-z]{2}\/[a-z]{2}\/(search|shops\/search|search\/suggest|quick-order|basket\/shared|quote)$/.exec(path)?.[1]
  // A list that somebody sent is looked up like a quick order, and counts with it.
  if (page === "basket/shared" || page === "quote") return asked.get("p") ? "quick-order" : null
  if (page === "quick-order") return asked.get("list")?.trim() ? page : null
  return page && asked.get("q")?.trim() ? (page === "search/suggest" ? "suggest" : "search") : null
}
