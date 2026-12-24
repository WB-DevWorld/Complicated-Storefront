import { describe, expect, it } from "vitest"
import { branch, type Entry, facetsOf, matches, sorted, specificationsOf } from "@/lib/catalogue"
import { allow } from "@/lib/limit"

const entry = (id: string, more: Partial<Entry> = {}): Entry => ({ id, title: id, created: "2026-01-01", categories: [], collection: null, brand: null, specifications: [], price: 10, inStock: true, ...more })
const list = [
  entry("a", { brand: "Red", price: 30, specifications: [{ name: "Size", value: "4", unit: "L" }] }),
  entry("b", { brand: "Blue", price: null, inStock: false }),
  entry("c", { brand: "Red", price: 10, specifications: [{ name: "Size", value: "20", unit: "L" }] }),
]
const ids = (l: Entry[]) => l.map((e) => e.id).join("")

describe("lists", () => {
  it("filters by brand, stock, price and specification", () => {
    expect(ids(list.filter((e) => matches(e, { brands: ["Red"] })))).toBe("ac")
    expect(ids(list.filter((e) => matches(e, { inStock: true })))).toBe("ac")
    expect(ids(list.filter((e) => matches(e, { minPrice: 20 })))).toBe("a")
    expect(ids(list.filter((e) => matches(e, { specifications: { Size: ["20 L"] } })))).toBe("c")
  })
  it("puts products without a price last, both ways", () => { expect(ids(sorted(list, "price-asc"))).toBe("cab"); expect(ids(sorted(list, "price-desc"))).toBe("acb") })
  it("keeps the other brands countable after choosing one", () => {
    const f = facetsOf(list, { brands: ["Red"] })
    expect(f.brands).toEqual([{ value: "Red", count: 2 }, { value: "Blue", count: 1 }])
    expect(f.price).toEqual({ min: 10, max: 30 })
  })
  it("survives broken specifications", () => expect(specificationsOf({ metadata: { cetech_specifications: [null, { name: "" }, { name: "Watt", value: 5 }] } })).toEqual([{ name: "Watt", value: "5" }]))
  it("finds everything under a category, even in a loop", () => {
    const c = (id: string, parent_category_id: string | null) => ({ id, name: id, handle: id, parent_category_id })
    expect(branch([c("1", "3"), c("2", "1"), c("3", "2"), c("9", null)], "1").sort()).toEqual(["1", "2", "3"])
  })
})
it("lets a visitor through again after a minute", () => {
  for (let i = 0; i < 60; i++) expect(allow("v", 0)).toBe(true)
  expect(allow("v", 1)).toBe(false)
  expect(allow("v", 60_000)).toBe(true)
})
