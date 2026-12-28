import type { OrderFacts } from "../sales/index.js"
import { fateOf } from "./partners.service.js"

/** What one order earns its partner. Only arithmetic: no database, no network, no clock. Amounts are whole minor units. */
export type Terms = { /** The first day (UTC) of the orders they hold for. */ from: string; /** In hundredths of a percent. */ rate: number; waitingDays: number }
export type Decided = { step: number; decision: "counts" | "look" | "own" | "left" | "change"; base: number; rate: number; amount: number }
/** What the rules say about an order. A person may decide about those in `OPEN`. */
export type State = "lost" | "campaign" | "no-terms" | "unpaid" | "early" | "unsure" | "ready" | "look" | "own" | "change" | "approved" | "left"
export const OPEN = ["ready", "look", "own", "change"] as const satisfies State[]
/** `base`, `amount`: what approving it now would add. Once decided and unchanged: what was approved. */
export type Earned = { state: State; step: number; base: number; rate: number; amount: number; /** When its waiting days are over. */ readyAt: string | null }

const DAY = 86_400_000, CAMPAIGN_DAYS = 30
/** Half a unit goes up. In big numbers, because a product can be more than a number holds exactly. */
const part = (x: number, of: number, by: number) => Number((BigInt(x) * BigInt(of) * 2n + BigInt(by)) / (BigInt(by) * 2n))

/** The goods after discounts, without tax and delivery, for as much of the total as was paid and not paid back. */
export function baseOf(o: Pick<OrderFacts, "id" | "goods" | "total" | "paid" | "refunded">) {
  const kept = Math.min(o.total, Math.max(0, o.paid - o.refunded))
  if (![o.goods, o.total, o.paid, o.refunded].every((x) => Number.isSafeInteger(x) && x >= 0)) throw new Error(`The amounts of ${o.id} are no whole amounts`)
  return o.total && kept ? part(o.goods, kept, o.total) : 0
}

/** Whether a campaign's link was opened after the partner's. Then the campaign is credited, as in the profit report (insight/profit.ts). */
export function byCampaign(o: Pick<OrderFacts, "placedAt" | "campaign" | "referral">) {
  const placed = Date.parse(o.placedAt), campaign = Date.parse(o.campaign?.at ?? ""), partner = Date.parse(o.referral?.at ?? "")
  return campaign <= placed && placed - campaign <= CAMPAIGN_DAYS * DAY && !(partner <= placed && partner > campaign)
}

/** Those of the day the order was placed. `all`: the oldest first. */
export const termsOn = (all: readonly Terms[], placedAt: string) => all.filter((t) => t.from <= placedAt.slice(0, 10)).reduce<Terms | null>((a, t) => (a && a.from > t.from ? a : t), null)

/**
 * `lines`: what was decided about this order, the first first. `until`: all that happened before is known.
 * `own`: whether the partner made it. It only matters for an order that is "ready" or "look" without it.
 */
export function earningOf(o: OrderFacts, { terms, lines, until, now, own }: { terms: readonly Terms[]; lines: readonly Decided[]; until: Date | null; now: Date; own: boolean }): Earned {
  const fate = fateOf(o, false), base = fate === "lost" ? 0 : baseOf(o), first = lines[0]
  if (first) {
    const had = lines.reduce((a, l) => ({ base: a.base + l.base, amount: a.amount + l.amount }), { base: 0, amount: 0 }), same = { step: lines.length, ...had, rate: first.rate, readyAt: null }
    if (first.decision === "left") return { ...same, state: "left" }
    // The percentage stays the one that was approved.
    const more = { base: base - had.base, amount: part(base, first.rate, 10_000) - had.amount }
    return more.base || more.amount ? { state: "change", step: lines.length + 1, rate: first.rate, ...more, readyAt: null } : { ...same, state: "approved" }
  }
  const t = termsOn(terms, o.placedAt), over = t ? new Date(Date.parse(o.placedAt) + t.waitingDays * DAY) : null
  const state: State = fate === "lost" ? "lost" : byCampaign(o) ? "campaign" : !t || !over ? "no-terms" : fate === "waiting" ? "unpaid" : over > now ? "early" : !until || until < over ? "unsure" : own ? "own" : fate === "look" ? "look" : "ready"
  return { state, step: 1, base, rate: t?.rate ?? 0, amount: t ? part(base, t.rate, 10_000) : 0, readyAt: over?.toISOString() ?? null }
}
