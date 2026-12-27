/**
 * What was sold, what brought it, and what is left. Only arithmetic: no database, no network, no clock.
 *
 * Three figures, never mixed. **Generated** is what customers paid for goods and delivery, less what was paid back,
 * without tax. **Attributed** is the part of it that one rule credits to a campaign or a partner. **Profit** is what
 * was generated less every cost. A cost that nobody told us is missing, never zero, and then there is no profit figure.
 *
 * Amounts are whole minor units of one currency. ERPNext's books have the last word: this is for deciding, not for accounts.
 */
export type OrderSold = {
  id: string; currency: string; placedAt: string; cancelled: boolean
  /** After discounts, without tax. `total` holds the tax too. */
  goods: number; delivery: number; total: number; paid: number; refunded: number
  /** Whether it was paid with test money. Null when nobody can tell. */
  test: boolean | null
  campaign: { source: string; medium: string | null; name: string | null; at: string | null } | null
  referral: { code: string; at: string | null } | null
}
/** What an order cost, as it is now: goods that came back are taken off already. Null when it isn't known. */
export const COSTS = ["goods", "payment", "packing", "delivery", "commission"] as const
export type OrderCosts = Record<(typeof COSTS)[number], number | null>
/** What was spent on one campaign in the period. A campaign that cost nothing is written down with 0. */
export type Spent = { source: string; medium: string | null; name: string | null; currency: string; amount: number }

export type Credit = { kind: "campaign"; source: string; medium: string | null; name: string | null } | { kind: "partner"; code: string } | { kind: "none" }
export type Line = {
  credit: Credit; orders: number; generated: number
  /** Null when a cost of one of the orders is missing. */
  beforeMarketing: number | null
  /** Null when orders came and nobody wrote down what the campaign cost. */
  spent: number | null
  profit: number | null
  /** Null without orders or without the amount spent. */
  spentPerOrder: number | null
}
export type Report = {
  currency: string
  /** Every order is in exactly one of these. `counted` includes those of which nobody can tell whether the money was real: `perhapsTest`. */
  orders: { counted: number; unpaid: number; cancelled: number; paidBack: number; test: number; perhapsTest: number }
  generated: number; attributed: number; beforeMarketing: number | null; spent: number | null; profit: number | null
  /** Why a figure is null: how many orders have no such cost, and how many campaigns no amount spent. Empty when all is known. */
  missing: Partial<Record<(typeof COSTS)[number] | "spent", number>>
  lines: Line[]
}

const DAY = 86_400_000
const whole = (n: number, what: string) => { if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${what} is no whole amount: ${n}`); return n }
const none: Credit = { kind: "none" }

/**
 * Who is credited with an order: the newest campaign link or partner's link opened in the days before it. One order
 * is credited once, so the credited sums never come to more than what was generated.
 */
export function creditOf(o: Pick<OrderSold, "placedAt" | "campaign" | "referral">, days = 30): Credit {
  const placed = Date.parse(o.placedAt)
  const good = (at: string | null | undefined) => { const t = Date.parse(at ?? ""), age = placed - t; return age >= 0 && age <= days * DAY ? t : -Infinity }
  const campaign = good(o.campaign?.at), partner = good(o.referral?.at)
  if (o.referral && partner > campaign) return { kind: "partner", code: o.referral.code }
  if (o.campaign && campaign > -Infinity) return { kind: "campaign", source: o.campaign.source, medium: o.campaign.medium, name: o.campaign.name }
  return none
}

/** What an order generated: goods and delivery without tax, for as much of the total as was paid and not paid back. */
export function generatedBy(o: Pick<OrderSold, "id" | "goods" | "delivery" | "total" | "paid" | "refunded">) {
  const sold = whole(o.goods, `goods of ${o.id}`) + whole(o.delivery, `delivery of ${o.id}`), total = whole(o.total, `total of ${o.id}`)
  const kept = Math.min(total, Math.max(0, whole(o.paid, `paid of ${o.id}`) - whole(o.refunded, `refunded of ${o.id}`)))
  if (!total || !kept) return 0
  // In big numbers, because the product of two amounts can be more than a number holds exactly. Half a unit goes up.
  return Number((BigInt(sold) * BigInt(kept) * 2n + BigInt(total)) / (BigInt(total) * 2n))
}

const keyOf = (c: Credit) => (c.kind === "campaign" ? JSON.stringify([c.source, c.medium, c.name]) : c.kind === "partner" ? `partner ${c.code}` : "")
const plus = (a: number | null, b: number | null) => (a === null || b === null ? null : a + b)
const less = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b)

/**
 * The report of one period and one currency. Orders in another currency are an error and not left out: whoever asks
 * makes one report for each. `costs` are by the order's id.
 */
export function profitReport({ currency, orders, costs, spent, days = 30 }: { currency: string; orders: OrderSold[]; costs: ReadonlyMap<string, OrderCosts>; spent: Spent[]; days?: number }): Report {
  for (const x of [...orders, ...spent]) if (x.currency !== currency) throw new Error(`This report is in ${currency}, and one amount is in ${x.currency}`)
  if (new Set(orders.map((o) => o.id)).size !== orders.length) throw new Error("The same order came twice")
  const count = { counted: 0, unpaid: 0, cancelled: 0, paidBack: 0, test: 0, perhapsTest: 0 }, missing: Report["missing"] = {}
  const lines = new Map<string, Line>()
  const lineOf = (credit: Credit) => {
    const key = keyOf(credit), had = lines.get(key)
    if (had) return had
    // A partner is paid by commission, which is a cost of the order, and nobody pays for an order that came by itself.
    const line: Line = { credit, orders: 0, generated: 0, beforeMarketing: 0, spent: credit.kind === "campaign" ? null : 0, profit: null, spentPerOrder: null }
    lines.set(key, line)
    return line
  }
  for (const s of spent) { const line = lineOf({ kind: "campaign", source: s.source, medium: s.medium, name: s.name }); line.spent = (line.spent ?? 0) + whole(s.amount, `spent on ${s.name || s.source}`) }

  // Costs of orders that bring nothing in still leave the till: a payment fee, a parcel that came back.
  const lost = lineOf(none)
  for (const o of orders) {
    if (o.test) { count.test++; continue }
    const generated = generatedBy(o), known = costs.get(o.id)
    const state = generated ? "counted" : o.refunded > 0 ? "paidBack" : o.cancelled ? "cancelled" : "unpaid"
    count[state]++
    // Nobody paid yet, or it was called off: neither income nor cost is final, so it waits.
    if (state === "unpaid" || state === "cancelled") continue
    if (o.test === null) count.perhapsTest++
    const line = lineOf(creditOf(o, days))
    if (generated) line.orders++
    line.generated += generated
    let left: number | null = generated
    for (const c of COSTS) {
      const cost = known?.[c] ?? null
      if (cost === null) missing[c] = (missing[c] ?? 0) + 1
      left = less(left, cost === null ? null : whole(cost, `${c} cost of ${o.id}`))
    }
    line.beforeMarketing = plus(line.beforeMarketing, left)
  }
  const all = [...lines.values()].filter((l) => l !== lost || l.orders || l.beforeMarketing !== 0)
  for (const l of all) {
    if (l.spent === null) missing.spent = (missing.spent ?? 0) + 1
    l.profit = less(l.beforeMarketing, l.spent)
    l.spentPerOrder = l.spent !== null && l.orders ? Math.round(l.spent / l.orders) : null
  }
  const sum = (of: (l: Line) => number | null, from = all) => from.reduce<number | null>((a, l) => plus(a, of(l)), 0)
  const generated = sum((l) => l.generated)!, attributed = sum((l) => l.generated, all.filter((l) => l.credit.kind !== "none"))!
  return { currency, orders: count, generated, attributed, beforeMarketing: sum((l) => l.beforeMarketing), spent: sum((l) => l.spent), profit: sum((l) => l.profit), missing,
    lines: all.sort((a, b) => b.generated - a.generated || (keyOf(a.credit) < keyOf(b.credit) ? -1 : 1)) }
}
