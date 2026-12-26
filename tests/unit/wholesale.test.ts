import { expect, it, vi } from "vitest"
import { wholesaleFrom, wholesaleLink, withWholesale } from "@/commerce/wholesale"

const may = vi.hoisted(() => ({ quote: null as string | null, trade: false }))
vi.mock("@/lib/quotes", () => ({ quoteLink: () => may.quote }))
vi.mock("@/auth/trade-request", () => ({ tradeForm: () => may.trade || undefined }))

const of = (metadata: object) => wholesaleFrom({ metadata } as never)
const steps = [{ from: 1, to: 9, amount: 120 }, { from: 10, to: null, amount: 110 }]
it("counts pieces, and on a pack the packs that hold as many", () => {
  expect(of({ cetech_wholesale_from: 31 })).toBe(31); expect(of({ cetech_wholesale_from: 31, cetech_units_in_pack: 10 })).toBe(4)
  expect(of({ cetech_wholesale_from: 30, cetech_units_in_pack: 10 })).toBe(3)
  for (const n of [1, 0, -5, 2.5, "31", null, undefined]) expect(of({ cetech_wholesale_from: n })).toBeUndefined()
})
it("cuts the last step where wholesale begins, at the same price", () => {
  expect(withWholesale(steps, 31)).toEqual([steps[0], { from: 10, to: 30, amount: 110 }, { from: 31, to: null, amount: 110, wholesale: true }])
  expect(withWholesale(steps, 11)[1]).toEqual({ from: 10, to: 10, amount: 110 })
})
it("never hides a lower price that anybody gets", () => {
  for (const from of [5, 10]) expect(withWholesale(steps, from)).toEqual([steps[0], { ...steps[1], wholesale: true }])
})
it("leaves the steps alone without a number, without steps, or where the last one ends", () => {
  expect(withWholesale(steps, undefined)).toEqual(steps); expect(withWholesale([], 31)).toEqual([])
  expect(withWholesale([{ from: 10, to: 50, amount: 110 }], 31)).toEqual([{ from: 10, to: 50, amount: 110 }])
})
it("leads to asking for a price, else to the form for trade prices, else nowhere", async () => {
  const w = { path: "/gh/en", t: { quoteWholesale: "ask", tradeWholesale: "trade" } } as never
  may.quote = "/gh/en/quote?p=1.31"; may.trade = true
  expect(wholesaleLink(w, "variant_1", 31)).toEqual({ href: "/gh/en/quote?p=1.31", text: "ask" })
  may.quote = null; expect(wholesaleLink(w, "variant_1", 31)).toEqual({ href: "/gh/en/account/trade", text: "trade" })
  may.trade = false; expect(wholesaleLink(w, "variant_1", 31)).toBeNull()
})
