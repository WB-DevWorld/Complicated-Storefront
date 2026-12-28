import { decimalsOf, type PlaceId } from "../platform/index.js"

/** One line of goods or one delivery, as Medusa works it out: tax inside, discounts off, with all its decimals. */
export type Leaf = { id: string; place: PlaceId; kind: "goods" | "delivery"; total: number; tax: number }
/** The same in whole minor units. `total` is what the customer pays for it, and `tax` is inside. */
export type Share = Leaf
/** What one seller's part comes to. goods and delivery are without tax, so the three add up to total. */
export type Amounts = { goods: number; delivery: number; tax: number; total: number }

// As text first: 1.005 * 100 is 100.49999999999999 for a computer.
const units = (amount: number, currency: string) => {
  if (!Number.isFinite(amount) || amount < 0) throw new Error("Not an amount")
  return Number(`${amount.toFixed(8)}e${decimalsOf(currency)}`)
}

/**
 * Turns the leaves of an order into whole minor units that add up to what the customer was charged, to the last one.
 * Medusa rounds only the sum, so each leaf alone may be a fraction. Every leaf is rounded down, and the units that are
 * left go to those that lost most. Throws when the leaves are not this order: then nobody may divide it.
 */
export function shares(leaves: Leaf[], charged: number, currency: string): Share[] {
  const exact = leaves.map((l) => units(l.total, currency)), sum = exact.reduce((a, b) => a + b, 0)
  if (!Number.isSafeInteger(charged) || Math.abs(sum - charged) > 0.51) throw new Error(`The lines come to ${sum} and the customer was charged ${charged}`)
  // A computer's 1249.9999999 is 1250.
  const whole = exact.map((x) => Math.floor(x + 1e-6)), order = exact.map((x, i) => ({ i, lost: x - whole[i]! })).sort((a, b) => b.lost - a.lost || a.i - b.i)
  let left = charged - whole.reduce((a, b) => a + b, 0)
  for (let at = 0; left > 0; at = (at + 1) % order.length, left--) whole[order[at]!.i]!++
  // Only by the last unit, when everything is whole already and the sum was rounded down.
  for (const { i } of order.toReversed()) if (left < 0 && whole[i]! > 0) { whole[i]!--; left++ }
  return leaves.map((l, i) => ({ ...l, total: whole[i]!, tax: Math.min(whole[i]!, Math.round(units(l.tax, currency))) }))
}

/** What the customer is charged for these leaves: Medusa's sum, rounded once. */
export const chargeOf = (leaves: Pick<Leaf, "total">[], currency: string) => Math.round(leaves.reduce((all, l) => all + units(l.total, currency), 0) + 1e-6)

export function amountsOf(some: Pick<Share, "kind" | "total" | "tax">[]): Amounts {
  const net = (kind: Share["kind"]) => some.filter((s) => s.kind === kind).reduce((all, s) => all + s.total - s.tax, 0), of = (what: "tax" | "total") => some.reduce((all, s) => all + s[what], 0)
  return { goods: net("goods"), delivery: net("delivery"), tax: of("tax"), total: of("total") }
}

/**
 * The part of `whole` that belongs to the next `more` of `all`, when `before` went already. Whatever the steps, the
 * pieces of the whole add up to the whole.
 */
export const slice = (whole: number, all: number, before: number, more: number) => (all === 0 ? 0 : Math.round((whole * (before + more)) / all) - Math.round((whole * before) / all))
