import type { Storefront } from "./config"
import { regions } from "./medusa"

/** Exchange rates are only for "about" amounts beside the real price. No payment uses them. */
export type Rates = { base: string; at: Date; until: number; rates: Record<string, number>; books?: { currencies: string[]; at: Date } }
const HOUR = 3_600_000
const MAX_AGE = 48 * HOUR
const kept = new Map<string, { until: number; value: Rates | null }>()

/** Some sources send a row for each currency, each with its day. Only the newest day's count: an older one has no date of its own on the page. */
function fromRows(rows: { date?: string; base?: string; quote?: string; rate?: number }[]) {
  const date = rows.map((r) => r?.date ?? "").sort().at(-1), base = rows.find((r) => r?.date === date)?.base
  return { base, date, rates: Object.fromEntries(rows.flatMap((r) => (r?.date === date && r.base === base && r.quote ? [[r.quote.toUpperCase(), Number(r.rate)]] : []))) }
}
export function readRates(body: unknown): Rates | null {
  if (Array.isArray(body)) return body.length ? readRates(fromRows(body)) : null
  const b = body as { base?: string; base_code?: string; date?: string; time_last_update_unix?: number; rates?: Record<string, number> } | null
  const base = b?.base ?? b?.base_code
  const at = b?.time_last_update_unix ? new Date(b.time_last_update_unix * 1000) : new Date(b?.date ?? NaN)
  if (!base || !b?.rates || Number.isNaN(at.getTime())) return null
  return { base: base.toUpperCase(), at, until: at.getTime() + MAX_AGE, rates: { ...b.rates, [base.toUpperCase()]: 1 } }
}

/**
 * ERPNext's own rate of the day, which the Bridge keeps on a region (`cetech_rate`). The company's
 * books use it, so it wins over the market's. After `valid_until`, its last day, it is not used.
 */
export function withBooks(market: Rates | null, sent: unknown, now = Date.now()): Rates | null {
  const r = sent as { from?: unknown; to?: unknown; rate?: unknown; date?: unknown; valid_until?: unknown } | null | undefined
  const code = (v: unknown) => (typeof v === "string" && /^[a-z]{3}$/i.test(v) ? v.toUpperCase() : null)
  const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) ? Date.parse(v) : NaN)
  const from = code(r?.from), to = code(r?.to), rate = Number(r?.rate), at = day(r?.date), until = day(r?.valid_until) + 24 * HOUR
  if (!from || !to || from === to || !(rate > 0 && Number.isFinite(rate)) || !(at <= now && now < until)) return market
  const books = { currencies: [from, to], at: new Date(at) }
  const known = market && now <= market.until ? market.rates[from] : undefined
  if (!market || !known) return { base: from, at: books.at, until, rates: { [from]: 1, [to]: rate }, books }
  return { ...market, rates: { ...market.rates, [to]: known * rate }, books }
}

export function convert(rates: Rates | null, amount: number, from: string, to: string, now = Date.now()) {
  if (!rates || now > rates.until) return null
  const a = rates.rates[from.toUpperCase()], b = rates.rates[to.toUpperCase()]
  return a && b && a > 0 && b > 0 ? (amount / a) * b : null
}
/** The day of the oldest rate behind an amount. */
export const dated = (r: Rates, from: string, to: string) =>
  r.books?.currencies[1] && [from, to].some((c) => c.toUpperCase() === r.books!.currencies[1]) && r.books.at < r.at ? r.books.at : r.at

const LONGEST = 500_000
/** A list of rates is short. A service that never stops sending must not fill the shop's memory. */
async function wordsOf(answer: Response) {
  const parts: Uint8Array[] = []
  let size = 0
  for await (const part of (answer.body ?? []) as unknown as AsyncIterable<Uint8Array>) { if ((size += part.length) > LONGEST) throw new Error("Too long"); parts.push(part) }
  return Buffer.concat(parts).toString("utf8")
}

async function market(s: Storefront): Promise<Rates | null> {
  if (!s.ratesUrl) return null
  const had = kept.get(s.ratesUrl)
  if (had && had.until > Date.now()) return had.value
  let value: Rates | null = null
  try {
    const answer = await fetch(s.ratesUrl, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4000) })
    if (answer.ok) value = readRates(JSON.parse(await wordsOf(answer)))
  } catch { /* the page works without estimates */ }
  kept.set(s.ratesUrl, { until: Date.now() + (value ? HOUR : 60_000), value: value ?? had?.value ?? null })
  return value ?? had?.value ?? null
}
export async function ratesFor(s: Storefront): Promise<Rates | null> {
  const [found, list] = await Promise.all([market(s), regions(s).catch(() => [])])
  return list.reduce<Rates | null>((r, region) => withBooks(r, region.metadata?.cetech_rate), found)
}
