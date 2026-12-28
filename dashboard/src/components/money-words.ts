import type { Payout, Rules } from "../money"

/** What the pages about sellers' money say. */
export const amountOf = (minor: number, currency: string) => { const f = new Intl.NumberFormat("en", { style: "currency", currency }); return f.format(minor / 10 ** f.resolvedOptions().maximumFractionDigits!) }
export const PAYOUT: Record<Payout["state"], string> = { proposed: "Waits for a yes", approved: "Approved, not paid yet", paid: "Paid", refused: "Refused", failed: "Not paid" }
export const PAYOUT_TONE: Record<Payout["state"], "on" | "part" | "off" | "bad"> = { proposed: "part", approved: "part", paid: "on", refused: "off", failed: "bad" }
/** What stands in a statement. The names are the back end's (backend/src/ledger/store.ts). */
const LINE: Record<string, string> = { sale: "Sale, less commission and fees", share: "Given at once, with the customer's payment", fee: "Paystack's fee", refund: "Paid back to the customer", taken_back: "Taken by Paystack for a refund", set_aside: "Set aside for a payout", given_back: "A payout was stopped, so the money is back", correction: "Correction" }
export const lineOf = (what: string) => LINE[what] ?? what
/** The rules of a store's money, each with its choices. The usual one stands first. */
type Choice = { [K in keyof Rules]: Rules[K] extends number ? never : K }[keyof Rules]
export const RULES: { [K in Choice]: { ask: string; more?: string; choices: [Rules[K], string][] } } = {
  way: { ask: "How sellers get their share", more: "At once: Paystack gives it to them with each payment. Later: it waits in the platform’s account.", choices: [["divided", "At once, from Paystack"], ["later", "Later, in a payout"]] },
  freeWhen: { ask: "From when a payout may take the money", more: "The days in the seller’s terms are counted from then.", choices: [["closed", "When the time for returns is over"], ["delivered", "When the goods are delivered"], ["paid", "When the customer has paid"]] },
  feeBearer: { ask: "Who pays Paystack’s fee", choices: [["store", "The store"], ["sellers", "The sellers, each their part"], ["platform", "The platform"]] },
  recover: { ask: "When a seller owes money", more: "If nothing is kept back, somebody has to ask them for it.", choices: [[true, "Keep it from next sales"], [false, "Keep nothing back"]] },
  refundFrom: { ask: "From where Paystack takes a refund", more: "A fact about Paystack. It counts at once, for older orders too.", choices: [["main", "The platform’s account"], ["accounts", "The receivers’ accounts"]] },
  commissionBack: { ask: "Commission and the platform’s fee, when a customer is paid back", choices: [[true, "They go back too"], [false, "They stay"]] },
}
export const percentOf = (hundredths: number) => `${hundredths / 100}%`
export const DIFFERENCE: Record<string, string> = { missing_here: "Paystack has a payment that isn't in our books", missing_there: "We booked a payment that Paystack doesn't have", amount: "The amount of a payment", share: "What one receiver got", fee: "Paystack's fee", refund: "What was paid back" }
