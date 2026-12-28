export function money(amount: number, currency: string, language: string) {
  // A missing amount must never reach a customer as "NaN" or as nothing to pay.
  if (!Number.isFinite(amount)) throw new Error("An amount is missing")
  return new Intl.NumberFormat(language, { style: "currency", currency: currency.toUpperCase(), currencyDisplay: "narrowSymbol" }).format(amount)
}

/** An amount that our back end keeps in the smallest unit of the money: 1250 is 12.50. */
export const fromMinor = (minor: number, currency: string) => minor / 10 ** new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits!

/** "Ghanaian Cedi (GHS)", for a sentence. */
export const currencyName = (currency: string, language: string) => {
  const code = currency.toUpperCase()
  return `${new Intl.DisplayNames([language], { type: "currency" }).of(code) ?? code} (${code})`
}

export type RawPrice = {
  amount: number; currency_code: string; min_quantity: number | null; max_quantity: number | null
  price_list_id: string | null; rules_count: number | null
}
export type Step = { from: number; to: number | null; amount: number }

/**
 * The quantity prices anybody gets. Prices of a price list, or with a rule such as a customer
 * group, are left out: Medusa's store address returns those too, and they are not public.
 *
 * During a sale Medusa charges the lower of the sale price and the step, so the steps say that too.
 */
export function quantitySteps(prices: RawPrice[] | undefined, currency: string, sale?: number): Step[] {
  const steps = publicSteps(prices, currency)
  if (sale === undefined) return steps
  const paid = steps.map((s) => ({ ...s, amount: Math.min(s.amount, sale) })).reduce<Step[]>((all, s) => {
    const last = all.at(-1)
    return last?.amount === s.amount && last.to === s.from - 1 ? [...all.slice(0, -1), { ...last, to: s.to }] : [...all, s]
  }, [])
  return paid.length > 1 ? paid : []
}
function publicSteps(prices: RawPrice[] | undefined, currency: string): Step[] {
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
