import { describe, expect, it } from "vitest"
import { creditOf, generatedBy, type OrderCosts, type OrderSold, profitReport, type Spent } from "../src/insight/profit.js"

const paint = { source: "facebook", medium: "paid", name: "paint_week" }
const order = (id: string, more: Partial<OrderSold> = {}): OrderSold => ({ id, currency: "GHS", placedAt: "2027-01-31T12:00:00Z", cancelled: false, goods: 40000, delivery: 0, total: 40000, paid: 40000, refunded: 0, test: false, campaign: null, referral: null, ...more })
const cost = (more: Partial<OrderCosts> = {}): OrderCosts => ({ goods: 32000, payment: 780, packing: 500, delivery: 0, commission: 0, ...more })
const facebook = { ...paint, at: "2027-01-20T12:00:00Z" }, kofi = { code: "KOFI2345", at: "2027-01-25T12:00:00Z" }
const spend = (amount: number, more: Partial<Spent> = {}): Spent => ({ ...paint, currency: "GHS", amount, ...more })
const report = (orders: OrderSold[], costs: Record<string, OrderCosts> = {}, spent: Spent[] = []) => profitReport({ currency: "GHS", orders, costs: new Map(Object.entries(costs)), spent })

describe("what an order generated", () => {
  it("leaves out tax and what was paid back, in the same share", () => {
    expect(generatedBy(order("a", { goods: 10000, delivery: 2000, total: 13800, paid: 13800 }))).toBe(12000)
    expect(generatedBy(order("a", { goods: 10000, delivery: 2000, total: 13800, paid: 13800, refunded: 6900 }))).toBe(6000)
    expect(generatedBy(order("a", { refunded: 40000 }))).toBe(0)
    expect(generatedBy(order("a", { paid: 0 }))).toBe(0)
    // More paid than asked for is not income.
    expect(generatedBy(order("a", { paid: 50000 }))).toBe(40000)
  })
  it("stays exact with very large amounts and refuses parts of a unit", () => {
    const big = 900_000_000_000_001
    expect(generatedBy(order("a", { goods: big, total: big, paid: big }))).toBe(big)
    expect(() => generatedBy(order("a", { goods: 0.5 }))).toThrow("no whole amount")
    expect(() => generatedBy(order("a", { refunded: -1 }))).toThrow("no whole amount")
  })
})

describe("who is credited", () => {
  it("credits the newer of a campaign and a partner, once", () => {
    expect(creditOf(order("a", { campaign: facebook, referral: kofi }))).toEqual({ kind: "partner", code: "KOFI2345" })
    expect(creditOf(order("a", { campaign: { ...facebook, at: "2027-01-26T12:00:00Z" }, referral: kofi }))).toEqual({ kind: "campaign", ...paint })
  })
  it("credits nobody for a link that is too old, opened after the order, or without a time", () => {
    for (const at of ["2027-01-01T11:59:59Z", "2027-01-31T12:00:01Z", "", "soon"]) expect(creditOf(order("a", { campaign: { ...facebook, at } })), at).toEqual({ kind: "none" })
    expect(creditOf(order("a", { referral: { code: "KOFI2345", at: null } }))).toEqual({ kind: "none" })
    expect(creditOf(order("a", { campaign: { ...facebook, at: "2027-01-01T12:00:00Z" } })).kind).toBe("campaign")
  })
})

describe("the report", () => {
  it("keeps generated, attributed and profit apart", () => {
    const r = report([order("a", { campaign: facebook }), order("b"), order("c", { referral: kofi })], { a: cost(), b: cost(), c: cost({ commission: 2000 }) }, [spend(4000)])
    expect(r).toMatchObject({ generated: 120000, attributed: 80000, beforeMarketing: 18160, spent: 4000, profit: 14160, missing: {} })
    expect(r.lines.find((l) => l.credit.kind === "campaign")).toMatchObject({ orders: 1, generated: 40000, beforeMarketing: 6720, spent: 4000, profit: 2720, spentPerOrder: 4000 })
    expect(r.lines.find((l) => l.credit.kind === "partner")).toMatchObject({ generated: 40000, spent: 0, profit: 4720 })
  })
  it("says a cost is missing and gives no profit, but still what was generated", () => {
    const r = report([order("a"), order("b")], { a: cost(), b: cost({ goods: null }) })
    expect(r).toMatchObject({ generated: 80000, beforeMarketing: null, profit: null, missing: { goods: 1 } })
    expect(report([order("a")]).missing).toEqual({ goods: 1, payment: 1, packing: 1, delivery: 1, commission: 1 })
  })
  it("doesn't take a campaign for free because nobody wrote down what it cost", () => {
    const orders = [order("a", { campaign: facebook })], costs = { a: cost() }
    expect(report(orders, costs)).toMatchObject({ beforeMarketing: 6720, spent: null, profit: null, missing: { spent: 1 } })
    expect(report(orders, costs, [spend(0)])).toMatchObject({ spent: 0, profit: 6720, missing: {} })
  })
  it("shows a campaign that brought nothing as a loss", () => {
    const r = report([], {}, [spend(3000), spend(1000)])
    expect(r).toMatchObject({ generated: 0, attributed: 0, spent: 4000, profit: -4000 })
    expect(r.lines).toEqual([expect.objectContaining({ orders: 0, spent: 4000, profit: -4000, spentPerOrder: null })])
  })
  it("counts the costs of an order that was paid back, and not its income", () => {
    const r = report([order("a", { refunded: 40000, cancelled: true })], { a: cost({ goods: 0 }) })
    expect(r).toMatchObject({ generated: 0, profit: -1280, orders: { counted: 0, paidBack: 1, cancelled: 0 } })
    expect(r.lines).toHaveLength(1)
  })
  it("leaves out test money, unpaid and cancelled orders, and says how many", () => {
    const r = report([order("a", { test: true }), order("b", { paid: 0 }), order("c", { paid: 0, cancelled: true }), order("d", { test: null })], { d: cost() })
    expect(r).toMatchObject({ generated: 40000, orders: { counted: 1, unpaid: 1, cancelled: 1, paidBack: 0, test: 1, perhapsTest: 1 }, missing: {} })
  })
  it("never adds two currencies, or one order twice", () => {
    expect(() => report([order("a", { currency: "USD" })])).toThrow("in USD")
    expect(() => report([], {}, [spend(1, { currency: "USD" })])).toThrow("in USD")
    expect(() => report([order("a"), order("a")])).toThrow("twice")
  })
  it("is empty without orders and spending", () => {
    expect(report([])).toMatchObject({ generated: 0, attributed: 0, spent: 0, profit: 0, missing: {}, lines: [] })
  })
  it("adds up: the lines make the whole, and attributed never passes generated", () => {
    const orders = Array.from({ length: 200 }, (_, i) => order(`o${i}`, { goods: 1000 + i * 37, delivery: i * 3, total: 1200 + i * 47, paid: 1200 + i * 47, refunded: i % 5 ? 0 : i * 11, campaign: i % 2 ? { ...facebook, name: `c${i % 7}` } : null, referral: i % 3 ? null : kofi }))
    const r = report(orders, Object.fromEntries(orders.map((o) => [o.id, cost({ goods: 500 })])), Array.from({ length: 7 }, (_, i) => spend(100 + i, { name: `c${i}` })))
    const of = (k: "generated" | "profit" | "orders") => r.lines.reduce((a, l) => a + l[k]!, 0)
    expect(of("generated")).toBe(r.generated); expect(of("profit")).toBe(r.profit); expect(of("orders")).toBe(r.orders.counted)
    expect(r.attributed).toBeLessThanOrEqual(r.generated); expect(r.profit).toBe(r.beforeMarketing! - r.spent!)
  })
})
