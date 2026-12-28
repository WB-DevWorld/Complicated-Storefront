import { z } from "zod"
import { event, type PlaceId } from "../platform/index.js"
import { divisionShape } from "./shares.js"

const id = z.string().min(1).max(200), at = z.iso.datetime({ offset: true }), amount = z.int().min(0)
export const said = {
  orderPaid: z.strictObject({ order: id, /** What Medusa and the customer call it. */ number: z.int().nullable().default(null), /** Paystack's. Null: no money went through Paystack. */ reference: z.string().min(1).max(200).nullable(), paidAt: at, /** What `Ledger.divide` answered, unchanged. */ division: divisionShape }),
  partRefunded: z.strictObject({ /** Medusa's number of the refund. */ refund: id, part: id, amount: z.int().positive(), goods: amount, delivery: amount, tax: amount, at }).refine((r) => r.goods + r.delivery + r.tax === r.amount, "Goods, delivery and tax don't add up to the refund"),
  partDelivered: z.strictObject({ part: id, at }), partClosed: z.strictObject({ part: id, at }),
  partHeld: z.strictObject({ part: id, held: z.boolean(), why: z.string().max(500), at }),
}
type Said<K extends keyof typeof said> = z.input<(typeof said)[K]>

/*
 * Whoever keeps the parts of orders says these, in the transaction of the change. The ledger never asks back, so it
 * needs to know nothing about orders. Said twice, they count once. One that comes before its order's payment waits.
 */
/** The whole order is paid. */
export const orderPaid = event<Said<"orderPaid">>("ledger.order_paid")
/** Money of one part really went back to the customer. An order cancelled after payment is a refund of all its parts. */
export const partRefunded = event<Said<"partRefunded">>("ledger.part_refunded")
export const partDelivered = event<Said<"partDelivered">>("ledger.part_delivered")
/** The time for returns is over and nothing is open. */
export const partClosed = event<Said<"partClosed">>("ledger.part_closed")
/** An open return or dispute: its money isn't paid out meanwhile. */
export const partHeld = event<Said<"partHeld">>("ledger.part_held")

/** Said by the ledger itself: a person has sent a seller their money. */
export const payoutPaid = event<{ payout: string; place: PlaceId; currency: string; amount: number; test: boolean }>("ledger.payout_paid")
