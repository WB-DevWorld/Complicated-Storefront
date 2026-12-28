import { MOMO, type Language, type Storefront } from "./config"
import type { Cart, PaymentSession } from "./medusa"
import { money } from "./money"
import { fill } from "@/text/seo"
import type { text } from "./text"

/** Selling to another country than the one the goods leave from (docs/architecture/SELLING-ABROAD.md). */
type Shop = Pick<Storefront, "medusa" | "abroad">
type Pays = Shop & Pick<Storefront, "payments">
export const isAbroad = (s: Pick<Storefront, "medusa">, country: string) => Boolean(s.medusa.shipsFrom) && s.medusa.shipsFrom !== country
/** Whether somebody decided how this shop sells to a country. At home there is nothing to decide. */
export const decidedFor = (s: Shop, country: string) => !isAbroad(s, country) || Boolean(s.abroad[country])

/**
 * The ways to pay a basket in this currency. A Mobile Money account in Ghana takes cedis only. A way that names its
 * currencies takes no others, and abroad only a way that names the currency is offered: a payment company
 * that can't take it would refuse the customer at the last step.
 */
export const waysToPay = (s: Pays, currency: string, country: string) => s.payments.filter((p) => {
  const c = currency.toLowerCase()
  if (p.provider === MOMO && c !== "ghs") return false
  return p.currencies ? p.currencies.includes(c) : !isAbroad(s, country)
})

/** Whether the goods of a basket are worth too little or too much to be sent to a country. */
export function worthStops(s: Shop, country: string, goods: number) {
  const { goodsFrom, goodsTo } = (isAbroad(s, country) && s.abroad[country]) || {}
  return (goodsFrom !== undefined && goods < goodsFrom) || (goodsTo !== undefined && goods > goodsTo)
}
/** What a customer abroad has to know before paying, in whole sentences. Nothing at home. */
export function toldAbroad({ shop, country, lang, t }: { shop: Shop; country: string; lang: Language; t: ReturnType<typeof text> }, currency: string): string[] {
  const rule = isAbroad(shop, country) ? shop.abroad[country] : undefined
  if (!rule) return []
  const limit = (words: string, amount: number | undefined) => (amount ? [fill(words, { amount: money(amount, currency, lang) })] : [])
  return [rule.duties === "customer" ? t.dutiesYours : t.dutiesOurs, ...limit(t.goodsFrom, rule.goodsFrom), ...limit(t.goodsTo, rule.goodsTo)]
}

/** The currency a way to pay really charges for this basket, when it is another than the basket's. */
export const chargedIn = (p: Pick<Storefront["payments"][number], "chargedIn"> | undefined, currency: string) => (p?.chargedIn && p.chargedIn !== currency.toLowerCase() ? p.chargedIn : undefined)
export type Charge = { currency: string; amount: number; rate: number; day: string }
/**
 * What the payment page will take, as Medusa wrote it on the payment (`cetech_charge`): the shop never works it out.
 * Null when it isn't there whole, in the currency the record names, and in step with the basket's own total.
 */
export function chargeOf(p: Pick<PaymentSession, "data"> | undefined, currency: string, total: Cart["total"]): Charge | null {
  const c = p?.data.cetech_charge as { currency_code?: unknown; amount?: unknown; rate?: unknown; rate_date?: unknown } | null | undefined
  if (typeof c !== "object" || !c || typeof c.currency_code !== "string" || c.currency_code.toLowerCase() !== currency) return null
  const amount = Number(c.amount), rate = Number(c.rate), day = typeof c.rate_date === "string" && /^\d{4}-\d\d-\d\d$/.test(c.rate_date) ? c.rate_date : null
  if (!(amount > 0 && rate > 0) || !Number.isFinite(amount) || !Number.isFinite(rate) || !day) return null
  // Rounded once, to the smallest coin. A whole unit apart is another basket's amount, or a rate that isn't the one it names.
  return Math.abs(amount - total * rate) < 1 ? { currency, amount, rate, day } : null
}
