const REMEMBER = 50_000

/** Counts what each key did since its first time, and starts again after `window` milliseconds. */
export function atMost(window: number) {
  const seen = new Map<string, { since: number; count: number }>()
  return (key: string, most: number, now = Date.now()) => {
    const had = seen.get(key)
    if (had && now - had.since < window) return ++had.count <= most
    if (seen.size >= REMEMBER) for (const [k, v] of seen) if (now - v.since >= window || seen.size >= REMEMBER) seen.delete(k)
    seen.set(key, { since: now, count: 1 })
    return true
  }
}

/**
 * How many forms one visitor may send in a minute. Generous, because many people can share one
 * address on a phone network. Each server counts for itself; the website in front should limit too.
 */
const forms = atMost(60_000), MOST = 60
export const allow = (key: string, now = Date.now()) => forms(key, MOST, now)
