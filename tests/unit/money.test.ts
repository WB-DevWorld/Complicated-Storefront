import { describe, expect, it } from "vitest"
import { money, quantitySteps, type RawPrice } from "@/lib/money"
import { convert, readRates } from "@/lib/rates"
import { seal, unseal } from "@/lib/session"

const price = (amount: number, min: number | null = null, more: Partial<RawPrice> = {}): RawPrice => ({ amount, currency_code: "ghs", min_quantity: min, max_quantity: null, price_list_id: null, rules_count: 0, ...more })

describe("quantity prices", () => {
  it("lists the steps in order", () => expect(quantitySteps([price(100, 50), price(120), price(110, 10)], "GHS")).toEqual([
    { from: 1, to: 9, amount: 120 }, { from: 10, to: 49, amount: 110 }, { from: 50, to: null, amount: 100 }]))
  it("never shows a price list, a customer group's price or another currency", () => expect(quantitySteps(
    [price(120), price(60, 10, { price_list_id: "plist" }), price(70, 10, { rules_count: 1 }), price(5, 10, { currency_code: "usd" })], "ghs")).toEqual([]))
  it("shows no table for one price", () => expect(quantitySteps([price(120)], "ghs")).toEqual([]))
})

describe("amounts", () => {
  it("never shows a missing amount", () => expect(() => money(undefined as unknown as number, "ghs", "en")).toThrow())
  it("uses each currency's own decimals", () => { expect(money(1500, "xof", "en")).not.toContain(".00"); expect(money(12.5, "usd", "en")).toBe("$12.50") })
})

describe("local estimates", () => {
  const rates = readRates({ base: "USD", date: "2026-12-24", rates: { GHS: 12.5, NGN: 1500 } })
  const now = Date.parse("2026-12-24T10:00:00Z")
  it("converts between two currencies", () => expect(convert(rates, 25, "ghs", "ngn", now)).toBe(3000))
  it("shows nothing from old, missing or broken rates", () => {
    expect(convert(rates, 25, "ghs", "ngn", now + 3 * 86_400_000)).toBeNull()
    expect(convert(rates, 25, "ghs", "xof", now)).toBeNull()
    expect(readRates({ rates: { GHS: 1 } })).toBeNull()
    expect(readRates(null)).toBeNull()
  })
})

describe("what the browser keeps", () => {
  process.env.SESSION_SECRET = "test-only"
  it("reads back only what it sealed, for the same shop, use and country", () => {
    const sealed = seal("north|cart|gh", "cart_1")
    expect(unseal("north|cart|gh", sealed)).toBe("cart_1")
    for (const scope of ["south|cart|gh", "north|order|gh", "north|cart|us"]) expect(unseal(scope, sealed)).toBeUndefined()
    expect(unseal("north|cart|gh", sealed.replace("cart_1", "cart_2"))).toBeUndefined()
    expect(unseal("north|cart|gh", undefined)).toBeUndefined()
  })
})
