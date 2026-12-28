const REMEMBER = 50_000

/** Counts what each key did since its first time, and starts again after `window` milliseconds. */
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

/**
 * How many forms one visitor may send in a minute. Generous, because many people can share one
 * address on a phone network. Each copy of the shop counts for itself, so with two copies at work a
 * visitor may get twice as much. The website in front should limit too.
 */
const forms = atMost(60_000), MOST = 60
export const allow = (key: string, now = Date.now()) => forms(key, MOST, now)

/**
 * Pages that search the whole shop, and how many one address may ask for in a minute. Phone networks in
 * Ghana put very many customers behind one address, so each is far above what a person does:
 * a search is 5 a second, so 100 people who all search three times in the same minute. Suggestions
 * come while somebody types, some for every search. A quick order looks up 50 lines at once, and few people use it.
 * Counted apart from forms, so that searching never stops an order.
 */
const READS = { search: 300, suggest: 900, "quick-order": 60 }
export type Read = keyof typeof READS
const reads = atMost(60_000)
export const mayRead = (read: Read, key: string, now = Date.now()) => reads(`${read}|${key}`, READS[read], now)

/** Which of them an address inside the app is, when it asks for work: the empty search page and form cost nothing. */
export function costly(path: string, asked: URLSearchParams): Read | null {
  try { path = decodeURIComponent(path) } catch { return null }
  const page = /^\/s\/[^/]+\/[a-z]{2}\/[a-z]{2}\/(search|shops\/search|search\/suggest|quick-order|basket\/shared|quote)$/.exec(path)?.[1]
  // A list that somebody sent is looked up like a quick order, and counts with it.
  if (page === "basket/shared" || page === "quote") return asked.get("p") ? "quick-order" : null
  if (page === "quick-order") return asked.get("list")?.trim() ? page : null
  return page && asked.get("q")?.trim() ? (page === "search/suggest" ? "suggest" : "search") : null
}
