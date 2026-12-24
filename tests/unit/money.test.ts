import { describe, expect, it } from "vitest"
import { money, quantitySteps, type RawPrice } from "@/lib/money"
import { convert, dated, readRates, withBooks } from "@/lib/rates"
import { seal, unseal } from "@/lib/session"

const price = (amount: number, min: number | null = null, more: Partial<RawPrice> = {}): RawPrice => ({ amount, currency_code: "ghs", min_quantity: min, max_quantity: null, price_list_id: null, rules_count: 0, ...more })

describe("quantity prices", () => {
  it("lists the steps in order", () => expect(quantitySteps([price(100, 50), price(120), price(110, 10)], "GHS")).toEqual([
    { from: 1, to: 9, amount: 120 }, { from: 10, to: 49, amount: 110 }, { from: 50, to: null, amount: 100 }]))
  it("never shows a price list, a customer group's price or another currency", () => expect(quantitySteps(
    [price(120), price(60, 10, { price_list_id: "plist" }), price(70, 10, { rules_count: 1 }), price(5, 10, { currency_code: "usd" })], "ghs")).toEqual([]))
  // The shape the Commerce Bridge says it sends: cetech_commerce_bridge issue 84.
  it("goes back to the price of one in a gap, and after a last step that ends", () => expect(quantitySteps(
    [price(120), price(110, 10, { max_quantity: 19 }), price(100, 50, { max_quantity: 99 })], "ghs")).toEqual([
    { from: 1, to: 9, amount: 120 }, { from: 10, to: 19, amount: 110 }, { from: 20, to: 49, amount: 120 },
    { from: 50, to: 99, amount: 100 }, { from: 100, to: null, amount: 120 }]))
  it("charges the lower of a sale and the step, as Medusa does", () => {
    const all = [price(120), price(110, 10), price(90, 50)]
    expect(quantitySteps(all, "ghs", 100)).toEqual([{ from: 1, to: 49, amount: 100 }, { from: 50, to: null, amount: 90 }])
    expect(quantitySteps(all, "ghs", 80)).toEqual([])
    expect(quantitySteps(all, "ghs")).toHaveLength(3)
  })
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

describe("ERPNext's own rate", () => {
  const market = readRates({ base: "USD", date: "2026-12-24", rates: { GHS: 12.5, NGN: 1500 } })
  const sent = { from: "usd", to: "ghs", rate: "12", date: "2026-12-23", valid_until: "2026-12-26", source: "ERPNext" }
  const at = (day: string) => Date.parse(`${day}T10:00:00Z`)
  it("wins over the market's, and others follow it", () => {
    const r = withBooks(market, sent, at("2026-12-24"))
    expect(convert(r, 10, "usd", "ghs", at("2026-12-24"))).toBe(120)
    expect(convert(r, 24, "ghs", "ngn", at("2026-12-24"))).toBe(3000)
    expect(dated(r!, "ghs", "ngn").toISOString()).toContain("2026-12-23")
    expect(dated(r!, "usd", "ngn").toISOString()).toContain("2026-12-24")
  })
  it("works alone, through its last day and no longer", () => {
    const r = withBooks(null, sent, at("2026-12-26"))
    expect(convert(r, 10, "usd", "ghs", at("2026-12-26"))).toBe(120)
    expect(convert(r, 10, "usd", "ghs", at("2026-12-27"))).toBeNull()
    expect(withBooks(null, sent, at("2026-12-27"))).toBeNull()
  })
  it("ignores one that is broken, or from tomorrow", () => {
    for (const bad of [null, {}, { ...sent, rate: "0" }, { ...sent, rate: "x" }, { ...sent, valid_until: "soon" }, { ...sent, to: "usd" }, { ...sent, date: "2026-12-25" }]) expect(withBooks(market, bad, at("2026-12-24"))).toBe(market)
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
