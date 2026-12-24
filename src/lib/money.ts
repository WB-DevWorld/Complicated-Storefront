export function money(amount: number, currency: string, language: string) {
  // A missing amount must never reach a customer as "NaN" or as nothing to pay.
  if (!Number.isFinite(amount)) throw new Error("An amount is missing")
  return new Intl.NumberFormat(language, { style: "currency", currency: currency.toUpperCase(), currencyDisplay: "narrowSymbol" }).format(amount)
}

export type RawPrice = {
  amount: number; currency_code: string; min_quantity: number | null; max_quantity: number | null
  price_list_id: string | null; rules_count: number | null
}
export type Step = { from: number; to: number | null; amount: number }

/**
 * The quantity prices anybody gets. Prices of a price list, or with a rule such as a customer
 * group, are left out: Medusa's store address returns those too, and they are not public.
 */
export function quantitySteps(prices: RawPrice[] | undefined, currency: string): Step[] {
  const steps = (prices ?? [])
    .filter((p) => p.currency_code.toLowerCase() === currency.toLowerCase() && !p.price_list_id && !p.rules_count)
    .map((p) => ({ from: p.min_quantity ?? 1, to: p.max_quantity, amount: Number(p.amount) }))
    .sort((a, b) => a.from - b.from)
  if (!steps.some((s) => s.from > 1)) return []
  return steps.map((s, i) => ({ ...s, to: steps[i + 1] ? steps[i + 1]!.from - 1 : s.to }))
}
