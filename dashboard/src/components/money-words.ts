import type { Payout } from "../money"

/** What the pages about sellers' money say. */
export const amountOf = (minor: number, currency: string) => { const f = new Intl.NumberFormat("en", { style: "currency", currency }); return f.format(minor / 10 ** f.resolvedOptions().maximumFractionDigits!) }
export const PAYOUT: Record<Payout["state"], string> = { proposed: "Waits for a yes", approved: "Approved, not paid yet", paid: "Paid", refused: "Refused", failed: "Not paid" }
export const PAYOUT_TONE: Record<Payout["state"], "on" | "part" | "off" | "bad"> = { proposed: "part", approved: "part", paid: "on", refused: "off", failed: "bad" }
/** What stands in a statement. The names are the back end's (backend/src/ledger/store.ts). */
const LINE: Record<string, string> = { sale: "Sale, less commission and fees", share: "Given at once, with the customer's payment", fee: "Paystack's fee", refund: "Paid back to the customer", taken_back: "Taken by Paystack for a refund", set_aside: "Set aside for a payout", given_back: "A payout was stopped, so the money is back", correction: "Correction" }
export const lineOf = (what: string) => LINE[what] ?? what
export const DIFFERENCE: Record<string, string> = { missing_here: "Paystack has a payment that isn't in our books", missing_there: "We booked a payment that Paystack doesn't have", amount: "The amount of a payment", share: "What one receiver got", fee: "Paystack's fee", refund: "What was paid back" }
