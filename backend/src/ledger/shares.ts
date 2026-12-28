import { z } from "zod"
import { businessId, placeId, refuse, storeId } from "../platform/index.js"

/** Whole minor units of one currency. */
const amount = z.int().min(0)
const currency = z.string().regex(/^[A-Z]{3}$/)
/** What a store takes of a seller's sale: the registry's terms of the place, as they are. `least` and `most` are for one part of an order. */
export const termsShape = z.strictObject({ firstDay: z.iso.date(), /** Hundredths of a percent. */ commission: z.int().min(0).max(10_000), fixed: amount, least: amount.nullable(), most: amount.nullable(), currency: currency.nullable(), /** Counts on delivery as well as goods. Never on tax. */ onDelivery: z.boolean(), payoutDays: z.int().min(0).max(365) })
export type Terms = z.output<typeof termsShape>
/** What the platform takes of a store's sale, by the store's plan. `percent` in hundredths. */
export const feeShape = z.strictObject({ percent: z.int().min(0).max(10_000), fixed: amount })
type Take = Pick<Terms, "commission" | "fixed" | "least" | "most" | "onDelivery"> & { onTax?: boolean }
/** It counts on the whole payment, tax and delivery too: Medusa does the same by itself for a store with one seller, and both have to come to one number. */
export const takeOf = (fee: z.output<typeof feeShape> | null): Take => ({ commission: fee?.percent ?? 0, fixed: fee?.fixed ?? 0, least: null, most: null, onDelivery: true, onTax: true })

/** How a store's money is handled. Paystack and a lawyer haven't said yet which of these are possible, so none is fixed in code. */
export const rulesShape = z.strictObject({
  /** divided: Paystack gives each seller their share of a payment itself. later: it stays in the main account until a payout. */
  way: z.enum(["divided", "later"]).default("divided"),
  /** From when a payout may take the money of a part: the terms' `payoutDays` after this. */
  freeWhen: z.enum(["paid", "delivered", "closed"]).default("closed"),
  /** Who bears what Paystack takes for itself. */
  feeBearer: z.enum(["store", "sellers", "platform"]).default("store"),
  /** The most that Paystack's fee can be, in hundredths of a percent. Who bears it has to have that much of the payment, or Paystack refuses the payment. */
  feeAtMost: z.int().min(0).max(2000).default(200),
  /** Whether old debt is kept back from the next share. */
  recover: z.boolean().default(true),
  /** Where Paystack takes a refund of a divided payment from: our main account, or the receivers' own. */
  refundFrom: z.enum(["main", "accounts"]).default("main"),
  /** Whether commission and the platform's fee go back with a refund. */
  commissionBack: z.boolean().default(true),
  leastPayout: z.int().min(1).default(1),
})
export type Rules = z.output<typeof rulesShape>
export const USUAL: Rules = rulesShape.parse({})

export type Sold = { goods: number; delivery: number; tax: number }
/** On what remains of one part, after discounts. Rounded once, half up, and never more than what it is counted on. */
export function takenOf(terms: Take, sold: Sold): number {
  const basis = Math.max(0, sold.goods) + (terms.onDelivery ? Math.max(0, sold.delivery) : 0) + (terms.onTax ? Math.max(0, sold.tax) : 0)
  if (!basis) return 0
  const raw = Number((BigInt(basis) * BigInt(terms.commission) + 5000n) / 10_000n) + terms.fixed
  return Math.min(basis, terms.most ?? Infinity, Math.max(terms.least ?? 0, raw))
}

/** Divides an amount by weights, to the last unit: whoever lost most by rounding down gets the next one. */
export function spread(total: number, weights: number[]): number[] {
  const all = weights.reduce((a, b) => a + BigInt(b), 0n)
  if (all <= 0n) throw new Error("Nothing to divide by")
  const exact = weights.map((w) => ({ down: Number((BigInt(total) * BigInt(w)) / all), rest: (BigInt(total) * BigInt(w)) % all }))
  const left = total - exact.reduce((a, e) => a + e.down, 0)
  const order = exact.map((_, i) => i).sort((a, b) => (exact[b]!.rest > exact[a]!.rest ? 1 : exact[b]!.rest < exact[a]!.rest ? -1 : a - b))
  const more = new Set(order.slice(0, left))
  return exact.map((e, i) => e.down + (more.has(i) ? 1 : 0))
}

const id = z.string().min(1).max(200), code = z.string().regex(/^[A-Za-z0-9_]{3,60}$/)
const sold = { part: id, place: placeId, /** The seller's. */ business: businessId, /** After discounts, without tax. */ goods: amount, delivery: amount, tax: amount }
/** What has to be known before a payment can be divided. `business` is the one that owns the store. */
export const askShape = z.strictObject({
  store: storeId, business: businessId, currency, test: z.boolean(), /** Paystack's code of the store's own receiving account. Null: its money stays in the main account. */ account: code.nullable(),
  parts: z.array(z.strictObject({ ...sold, terms: termsShape, /** The platform's. */ fee: feeShape.nullable(), account: code.nullable() })).min(1).max(200),
})
export type Ask = z.input<typeof askShape>

/** The answer, which whoever asked keeps and hands back unchanged when the order is paid. */
export const divisionShape = z.strictObject({
  store: storeId, business: businessId, currency, test: z.boolean(), amount: z.int().positive(), rules: rulesShape,
  account: code.nullable(), /** What Paystack gives the store itself. */ share: amount.nullable(), /** Whose share Paystack takes its fee from. Null: the main account's. */ bearer: code.nullable(),
  parts: z.array(z.strictObject({ ...sold, gross: amount, terms: termsShape, fee: feeShape.nullable(), commission: amount, platformFee: amount, /** Old debt kept back from the share. */ recovered: amount,
    account: code.nullable(), /** What Paystack gives the seller. Null: nothing was divided off. */ share: amount.nullable() })).min(1).max(200),
}).superRefine((d, wrong) => {
  const no = (message: string) => wrong.addIssue({ code: "custom", message }), sum = (of: number[]) => of.reduce((a, b) => a + b, 0)
  if (sum(d.parts.map((p) => p.gross)) !== d.amount) no("The parts don't add up to the payment")
  if (d.parts.some((p) => p.goods + p.delivery + p.tax !== p.gross)) no("Goods, delivery and tax don't add up to the part")
  if (new Set(d.parts.map((p) => p.place)).size !== d.parts.length || new Set(d.parts.map((p) => p.part)).size !== d.parts.length) no("A seller has two parts")
  if (d.parts.some((p) => (p.share !== null && !p.account) || p.commission > p.gross)) no("A share has nowhere to go, or is less than nothing")
  if ((d.share !== null && !d.account) || (d.bearer !== null && (d.bearer !== d.account || d.share === null))) no("The store's share has nowhere to go")
  if (sum(d.parts.map((p) => p.share ?? 0)) + (d.share ?? 0) > d.amount) no("More is given away than was paid")
})
export type Division = z.output<typeof divisionShape>

/** What is owed, by the place's id, and by the store under "". Only debts count here. */
export type Debts = Map<string, number>

/**
 * Who gets what of a payment. A part that the store's own business sells has no commission: it is the store's money.
 * Old debt is kept back, first from a seller's share and then from the store's.
 */
export function divide(ask: z.output<typeof askShape>, rules: Rules, debts: Debts): Division {
  const parts = ask.parts.map((p) => {
    const own = p.business === ask.business, gross = p.goods + p.delivery + p.tax, commission = own ? 0 : takenOf(p.terms, p), platformFee = takenOf(takeOf(p.fee), p)
    const divided = !own && rules.way === "divided" && p.account !== null, left = gross - commission, recovered = divided && rules.recover ? Math.min(left, debts.get(p.place) ?? 0) : 0
    return { ...p, gross, commission, platformFee, recovered, share: divided ? left - recovered : null }
  })
  // A fixed amount in another currency means nothing here.
  if (ask.parts.some((p) => p.business !== ask.business && p.terms.currency !== null && p.terms.currency !== ask.currency)) refuse("The terms of a seller are for another currency", 409)
  const amount = parts.reduce((a, p) => a + p.gross, 0)
  if (!amount) refuse("Nothing is paid, so there is nothing to divide", 409)
  // What is neither the store's nor given to a seller stays in the main account: sellers' money that waits, and the platform's fee.
  const mine = parts.reduce((a, p) => a + (p.business === ask.business ? p.gross : p.commission) - p.platformFee, 0)
  let share = ask.account === null ? null : Math.max(0, mine - (rules.recover ? (debts.get("") ?? 0) : 0))
  const fee = Number((BigInt(amount) * BigInt(rules.feeAtMost) + 9999n) / 10_000n), bears = rules.feeBearer === "store" && share !== null && share > 0 && share >= fee
  const sellers = parts.reduce((a, p) => a + (p.share ?? 0), 0)
  // Otherwise the main account pays the fee, so it keeps that much: first of the store's share and then of the sellers'. It stays theirs, in their balance.
  let lack = bears ? 0 : Math.max(0, sellers + (share ?? 0) + fee - amount)
  if (lack && share) { const kept = Math.min(share, lack); share -= kept; lack -= kept }
  if (lack && sellers) for (const [i, kept] of spread(lack, parts.map((p) => p.share ?? 0)).entries()) if (kept) parts[i]!.share! -= kept
  return { store: ask.store, business: ask.business, currency: ask.currency, test: ask.test, amount, rules, account: ask.account, share, bearer: bears ? ask.account : null, parts }
}
