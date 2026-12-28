import type { Read } from "./limit"
import { togetherAtMost } from "./shared-count"

/**
 * How many forms one visitor may send in a minute. Generous, because many people can share one
 * address on a phone network. All copies of the shop count together when they share a store
 * (shared-count.ts), and otherwise each for itself. The website in front should limit too.
 */
const forms = togetherAtMost("form", 60_000), MOST = 60
export const allow = (key: string, now = Date.now()) => forms(key, MOST, now)

/**
 * Pages that search the whole shop, and how many one address may ask for in a minute. Phone networks in
 * Ghana put very many customers behind one address, so each is far above what a person does:
 * a search is 5 a second, so 100 people who all search three times in the same minute. Suggestions
 * come while somebody types, some for every search. A quick order looks up 50 lines at once, and few people use it.
 * Counted apart from forms, so that searching never stops an order.
 */
const READS: Record<Read, number> = { search: 300, suggest: 900, "quick-order": 60 }
const reads = togetherAtMost("read", 60_000)
export const mayRead = (read: Read, key: string, now = Date.now()) => reads(`${read}|${key}`, READS[read], now)
