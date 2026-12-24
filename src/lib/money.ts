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
  const known = (prices ?? [])
    .filter((p) => p.currency_code.toLowerCase() === currency.toLowerCase() && !p.price_list_id && !p.rules_count)
    .map((p) => ({ from: p.min_quantity ?? 1, to: p.max_quantity, amount: Number(p.amount) }))
    .sort((a, b) => a.from - b.from)
  if (!known.some((s) => s.from > 1)) return []
  // The price of one has no limits, so Medusa charges it wherever no step covers the quantity.
  const one = known.find((s) => s.from === 1 && s.to === null)
  return known.flatMap((s, i) => {
    const next = known[i + 1]?.from ?? Infinity
    const to = Math.min(s === one ? Infinity : s.to ?? Infinity, next - 1)
    const gap = one && to + 1 < next ? [{ from: to + 1, to: end(next - 1), amount: one.amount }] : []
    return [{ ...s, to: end(to) }, ...gap]
  })
}
const end = (n: number) => (n === Infinity ? null : n)
