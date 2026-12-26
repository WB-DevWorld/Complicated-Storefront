import { tradeForm } from "@/auth/trade-request"
import { piecesIn } from "@/components/catalogue/facts"
import type { Variant } from "@/lib/medusa"
import type { Step } from "@/lib/money"
import type { place } from "@/lib/page"
import { quoteLink } from "@/lib/quotes"

/** ERPNext names this field (request T14 in docs/plan/REQUESTS-TO-TEAMS.md). It stands only here. */
const FIELD = "cetech_wholesale_from"
/** From how many the sales team would rather name a price. The field counts pieces, so on a pack this is the first number of packs that holds as many. */
export function wholesaleFrom(v: Pick<Variant, "metadata"> | undefined) {
  const n = v?.metadata?.[FIELD]
  return typeof n === "number" && Number.isInteger(n) && n > 1 ? Math.ceil(n / (piecesIn(v) ?? 1)) : undefined
}
/**
 * The price steps, with the last one cut where wholesale begins. The new row keeps the last step's
 * price, because that is what the basket charges for as many. A number inside an earlier step moves
 * to the last one: a lower price that anybody gets is never hidden behind a question.
 */
export function withWholesale(steps: Step[], from: number | undefined): (Step & { wholesale?: true })[] {
  const last = steps.at(-1)
  if (!from || !last || last.to !== null) return steps
  return [...steps.slice(0, -1), ...(from > last.from ? [{ ...last, to: from - 1 }] : []), { ...last, from: Math.max(from, last.from), wholesale: true }]
}
/** Where a customer asks for that price: for this many of it, or for trade prices. Null while the shop takes neither. */
export function wholesaleLink(w: Pick<ReturnType<typeof place>, "shop" | "country" | "path" | "t">, variant: string, quantity: number) {
  const quote = quoteLink(w, [{ variant_id: variant, quantity }])
  if (quote) return { href: quote, text: w.t.quoteWholesale }
  return tradeForm(w) ? { href: `${w.path}/account/trade`, text: w.t.tradeWholesale } : null
}
