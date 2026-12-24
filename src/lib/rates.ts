import type { Storefront } from "./config"

/** Exchange rates are only for "about" amounts beside the real price. No payment uses them. */
export type Rates = { base: string; at: Date; rates: Record<string, number> }
const HOUR = 3_600_000
const MAX_AGE = 48 * HOUR
const kept = new Map<string, { until: number; value: Rates | null }>()

export function readRates(body: unknown): Rates | null {
  const b = body as { base?: string; base_code?: string; date?: string; time_last_update_unix?: number; rates?: Record<string, number> } | null
  const base = b?.base ?? b?.base_code
  const at = b?.time_last_update_unix ? new Date(b.time_last_update_unix * 1000) : new Date(b?.date ?? NaN)
  if (!base || !b?.rates || Number.isNaN(at.getTime())) return null
  return { base: base.toUpperCase(), at, rates: { ...b.rates, [base.toUpperCase()]: 1 } }
}

export function convert(rates: Rates | null, amount: number, from: string, to: string, now = Date.now()) {
  if (!rates || now - rates.at.getTime() > MAX_AGE) return null
  const a = rates.rates[from.toUpperCase()], b = rates.rates[to.toUpperCase()]
  return a && b && a > 0 && b > 0 ? (amount / a) * b : null
}

export async function ratesFor(s: Storefront): Promise<Rates | null> {
  if (!s.ratesUrl) return null
  const had = kept.get(s.ratesUrl)
  if (had && had.until > Date.now()) return had.value
  let value: Rates | null = null
  try {
    const answer = await fetch(s.ratesUrl, { cache: "no-store", signal: AbortSignal.timeout(4000) })
    if (answer.ok) value = readRates(await answer.json())
  } catch { /* the page works without estimates */ }
  kept.set(s.ratesUrl, { until: Date.now() + (value ? HOUR : 60_000), value: value ?? had?.value ?? null })
  return value ?? had?.value ?? null
}
