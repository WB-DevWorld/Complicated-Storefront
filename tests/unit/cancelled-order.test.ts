import { expect, it } from "vitest"
import { asPlaced } from "@/lib/medusa"

it("says that a cancelled order is cancelled, with the total that was ordered", () => {
  // As Medusa 2.24 answers for an order that was paid and then cancelled by staff.
  const cancelled = { status: "canceled", total: 0, credit_line_total: 67.16, payment_status: "refunded", fulfillment_status: "not_fulfilled" }
  expect(asPlaced(cancelled)).toMatchObject({ fulfillment_status: "canceled", total: 67.16, payment_status: "refunded" })
  // Never paid: Medusa takes nothing off.
  expect(asPlaced({ status: "canceled", total: 67.16, fulfillment_status: "not_fulfilled" })).toMatchObject({ fulfillment_status: "canceled", total: 67.16 })
  const open = { status: "pending", total: 67.16, credit_line_total: 0, fulfillment_status: "shipped" }
  expect(asPlaced(open)).toBe(open)
  // Staff undid a packing to pack again. The order stands: nothing is packed yet.
  expect(asPlaced({ ...open, fulfillment_status: "canceled" })).toMatchObject({ fulfillment_status: "not_fulfilled", total: 67.16 })
})

it("keeps the ordered total of an order that was partly paid back, and says what was paid back", () => {
  // As Medusa 2.24 answers after a refund of 49.99: it comes off the total, and the goods keep their prices.
  const back = { status: "pending", total: 134.49, credit_line_total: 49.99, payment_status: "partially_refunded", fulfillment_status: "shipped" }
  expect(asPlaced(back)).toMatchObject({ total: 184.48, refunded: 49.99, fulfillment_status: "shipped" })
  expect(asPlaced({ ...back, total: 0, credit_line_total: 184.48, payment_status: "refunded", fulfillment_status: "canceled" })).toMatchObject({ total: 184.48, refunded: 184.48, fulfillment_status: "not_fulfilled" })
  // A credit without a refund is no money that went back.
  expect(asPlaced({ ...back, payment_status: "captured" })).toMatchObject({ total: 134.49 }); expect(asPlaced({ ...back, payment_status: "captured" })).not.toHaveProperty("refunded")
})
