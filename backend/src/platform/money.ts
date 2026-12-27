/**
 * Money is whole minor units (pesewas, cents) beside its currency, never a fraction and never two currencies in one sum.
 * Medusa sends amounts as people write them, 12.5 for 12.50, so they are turned here and only here.
 */
export type Money = { currency: string; minor: number }

export const decimalsOf = (currency: string) => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits!

/**
 * To the nearest minor unit, because Medusa works taxes and percentages out to many decimals: the tax inside 12.50 at
 * 20 percent comes as 2.0833333. Throws when it is no amount at all: a missing one must never count as nothing.
 */
export function minorOf(amount: unknown, currency: string): number {
  const n = typeof amount === "number" ? amount : typeof amount === "string" && amount.trim() ? Number(amount) : NaN
  // As text first: 1.005 * 100 is 100.49999999999999 for a computer.
  const minor = Math.sign(n) * Math.round(Number(`${Math.abs(n).toFixed(8)}e${decimalsOf(currency)}`))
  if (!Number.isSafeInteger(minor)) throw new Error(`Not an amount in ${currency}: ${String(amount)}`)
  return minor || 0
}
