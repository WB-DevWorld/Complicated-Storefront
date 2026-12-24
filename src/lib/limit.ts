/**
 * How many forms one visitor may send in a minute. Generous, because many people can share one
 * address on a phone network. Each server counts for itself; the website in front should limit too.
 */
const WINDOW = 60_000, MOST = 60, REMEMBER = 50_000
const seen = new Map<string, { since: number; count: number }>()

export function allow(key: string, now = Date.now()) {
  const had = seen.get(key)
  if (had && now - had.since < WINDOW) return ++had.count <= MOST
  if (seen.size >= REMEMBER) for (const [k, v] of seen) if (now - v.since >= WINDOW || seen.size >= REMEMBER) seen.delete(k)
  seen.set(key, { since: now, count: 1 })
  return true
}
