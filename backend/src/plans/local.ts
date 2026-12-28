import type { PlanTerms } from "./plans.service.js"

/** Where a price may stand only in the country's own money. Ghana: the Foreign Exchange Act, 2006 (Act 723), as the Bank of Ghana reads it. */
const OWN_MONEY: Record<string, string> = { GH: "GHS" }
export type Rate = { base: string; currency: string; rate: number; by: string; at: Date }

const digitsOf = (currency: string) => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2
/** Whole cedis, shillings and so on. What costs something never becomes free. */
const turned = (amount: number, from: string, to: string, rate: number) => (amount ? Math.max(1, Math.round((amount / 10 ** digitsOf(from)) * rate)) * 10 ** digitsOf(to) : 0)

/**
 * What these terms cost a business in this country, and the rate that was used. Null: they can't be said in its money,
 * because nobody has said the rate, or because they take a fixed amount of each sale, which must not move with a rate.
 */
export function localOf<T extends PlanTerms>(terms: T, country: string, rates: Rate[]): { terms: T; rate: number | null } | null {
  const currency = OWN_MONEY[country]
  if (!currency || currency === terms.currency) return { terms, rate: null }
  if (terms.fixed) return null
  // A share has no currency.
  if (!terms.price) return { terms: { ...terms, currency }, rate: null }
  const found = rates.find((r) => r.base === terms.currency && r.currency === currency)
  return found ? { terms: { ...terms, currency, price: turned(terms.price, terms.currency, currency, found.rate), introPrice: turned(terms.introPrice, terms.currency, currency, found.rate) }, rate: found.rate } : null
}
/** Which rates the platform's owner has to say, for these plans' currencies. */
export const wanted = (bases: string[]) => [...new Set(bases)].flatMap((base) => [...new Set(Object.values(OWN_MONEY))].filter((c) => c !== base).map((currency) => ({ base, currency })))
