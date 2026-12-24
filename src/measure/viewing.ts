/**
 * How many pages of a product are open right now. Each open page says so once in every turn, with
 * nothing but the product: no cookie, no number of its own, so nobody is recognised and one person
 * with two windows counts as two. What the last whole turn heard is the answer. In this memory only:
 * it is never kept, logged or sent on, and a second server would count its own visitors.
 */
export const TURN = 30_000
/** So that nobody can fill the memory with made-up products. */
const MOST = 5000
type State = { turn: number; now: Map<string, number>; before: Map<string, number> }
// On globalThis, because Next.js bundles the pages and the routes apart.
const state: State = ((globalThis as { __viewing?: State }).__viewing ??= { turn: 0, now: new Map(), before: new Map() })

function current() {
  const turn = Math.floor(Date.now() / TURN)
  if (turn !== state.turn) Object.assign(state, { turn, before: turn === state.turn + 1 ? state.now : new Map(), now: new Map() })
  return state
}
export function isOpen(shop: string, product: string) {
  const { now } = current(), key = `${shop}|${product}`
  if (now.has(key) || now.size < MOST) now.set(key, (now.get(key) ?? 0) + 1)
}
export const viewing = (shop: string, product: string) => current().before.get(`${shop}|${product}`) ?? 0
