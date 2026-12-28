import { describe, expect, it } from "vitest"
import { branch, type Entry, facetsOf, matches, narrows, sorted, specificationLines, specificationsOf, specificationValue } from "@/lib/catalogue"
import { allow } from "@/lib/visitor-limits"
import { inOrder } from "@/lib/medusa"

const entry = (id: string, more: Partial<Entry> = {}): Entry => ({ id, title: id, created: "2026-01-01", categories: [], collection: null, brand: null, specifications: [], price: 10, inStock: true, words: { name: [], brand: [], more: [], codes: [] }, ...more })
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
    expect(ids([...list, entry("d", { sale: true })].filter((e) => matches(e, { sale: true })))).toBe("d")
    expect(ids(list.filter((e) => matches(e, { specifications: { Size: ["20 L"] } })))).toBe("c")
  })
  it("offers no filter where nearly every product has its own value", () => {
    const each = (n: number, count: number) => Array.from({ length: n }, () => ({ count }))
    expect(narrows(each(1, 9))).toBe(false); expect(narrows(each(4, 1))).toBe(true); expect(narrows(each(6, 1))).toBe(false)
    expect(narrows([...each(20, 1), { count: 3 }])).toBe(false); expect(narrows(each(20, 2))).toBe(true)
  })
  it("puts products without a price last, both ways", () => { expect(ids(sorted(list, "price-asc"))).toBe("cab"); expect(ids(sorted(list, "price-desc"))).toBe("acb") })
  it("keeps the other brands countable after choosing one", () => {
    const f = facetsOf(list, { brands: ["Red"] })
    expect(f.brands).toEqual([{ value: "Red", count: 2 }, { value: "Blue", count: 1 }])
    expect(f.price).toEqual({ min: 10, max: 30 })
  })
  it("counts each group as if its own filter were off, for any mix of filters", () => {
    let seed = 7; const pick = (n: number) => (seed = (seed * 16807) % 2147483647) % n, name = () => ["Size", "Power", "Works on"][pick(3)]!, some = () => Array.from({ length: pick(3) }, () => String(pick(4)))
    for (let round = 0; round < 200; round++) {
      const all = Array.from({ length: 30 }, (_, i) => entry(String(i), { brand: pick(5) ? `B${pick(3)}` : null, price: pick(6) ? pick(9) : null, inStock: pick(3) > 0, sale: pick(3) === 0, specifications: Array.from({ length: pick(5) }, () => ({ name: name(), value: String(pick(4)), unit: pick(2) ? "L" : undefined })) }))
      const f = { brands: some().map((x) => `B${x}`), inStock: pick(3) === 0, sale: pick(4) === 0, minPrice: pick(2) ? pick(4) : undefined, maxPrice: pick(2) ? 4 + pick(5) : undefined, specifications: Object.fromEntries(Array.from({ length: pick(3) }, () => [name(), some()])) }
      const left = (group: string) => all.filter((e) => matches(e, f, group)), got = facetsOf(all, f), prices = left("price").flatMap((e) => e.price ?? [])
      const tally = (values: string[]) => Object.fromEntries([...new Set(values)].map((v) => [v, values.filter((x) => x === v).length])), told = (list: { value: string; count: number }[]) => Object.fromEntries(list.map((x) => [x.value, x.count]))
      expect(told(got.brands)).toEqual(tally(left("brand").flatMap((e) => e.brand ?? [])))
      expect(got.specifications.map((s) => s.key)).toEqual([...new Set(all.flatMap((e) => e.specifications.map((s) => s.name)))])
      for (const s of got.specifications) expect(told(s.values)).toEqual(tally(left(`s:${s.name}`).flatMap((e) => [...new Set(e.specifications.filter((x) => x.name === s.name).map(specificationValue))])))
      expect(got.price).toEqual(prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null); expect(got.inStock).toBe(all.filter((e) => matches(e, { ...f, inStock: true })).length)
      expect(got.sale).toBe(all.filter((e) => matches(e, { ...f, sale: true })).length)
    }
  })
  it("survives broken specifications", () => expect(specificationsOf({ metadata: { cetech_specifications: [null, { name: "" }, { name: "Watt", value: 5 }] } })).toEqual([{ name: "Watt", value: "5" }]))
  it("keeps yes-or-no specifications, and says them in the page's language", () => {
    const p = { metadata: { cetech_specifications: [{ name: "Inverter", value: true }, { name: "Dimmable", value: false }] } }
    expect(specificationsOf(p)).toEqual([{ name: "Inverter", value: "true" }, { name: "Dimmable", value: "false" }])
    expect(specificationLines(p, { yes: "Oui", no: "Non" })).toEqual([{ group: "", name: "Inverter", value: "Oui" }, { group: "", name: "Dimmable", value: "Non" }])
    expect(matches(entry("x", { specifications: specificationsOf(p) }), { specifications: { Inverter: ["true"] } })).toBe(true)
  })
  it("prints a specification with several values on one line, and lets each be a filter", () => {
    const p = { metadata: { cetech_specifications: [{ name: "Works on", value: "Wood" }, { name: "Length", value: 5, unit: "m" }, { name: "Works on", value: "Metal" }, { name: "Works on", value: "Wood" }] } }
    expect(specificationLines(p, { yes: "Yes", no: "No" })).toEqual([{ group: "", name: "Works on", value: "Wood, Metal" }, { group: "", name: "Length", value: "5 m" }])
    expect(matches(entry("x", { specifications: specificationsOf(p) }), { specifications: { "Works on": ["Metal"] } })).toBe(true)
  })
  it("finds everything under a category, even in a loop", () => {
    const c = (id: string, parent_category_id: string | null) => ({ id, name: id, handle: id, parent_category_id })
    expect(branch([c("1", "3"), c("2", "1"), c("3", "2"), c("9", null)], "1").sort()).toEqual(["1", "2", "3"])
  })
})
it("lets a visitor through again after a minute", async () => {
  for (let i = 0; i < 60; i++) expect(await allow("v", 0)).toBe(true)
  expect(await allow("v", 1)).toBe(false)
  expect(await allow("v", 60_000)).toBe(true)
})

it("shows sizes in one order, whatever order Medusa gives them in", () => {
  const size = (title: string, amount: number, variant_rank = 0) => ({ id: title, title, sku: null, manage_inventory: false, allow_backorder: false, variant_rank, calculated_price: { calculated_amount: amount, currency_code: "ghs" } })
  const names = (...variants: ReturnType<typeof size>[]) => inOrder({ id: "p", title: "Paint", handle: "paint", description: null, thumbnail: null, metadata: null, variants }).variants.map((v) => v.title)
  expect(names(size("20L", 520), size("4L", 120))).toEqual(["4L", "20L"])
  expect(names(size("4L", 120, 1), size("20L", 520, 0))).toEqual(["20L", "4L"])
  expect(names(size("10 mm", 5), size("6 mm", 5))).toEqual(["6 mm", "10 mm"])
})

it("puts what is out of stock last, and keeps the order of a search otherwise", () => {
  const found = [entry("x", { inStock: false, price: 1 }), entry("y", { price: 9 }), entry("z", { price: 5 })]
  expect(ids(sorted(found, "relevance"))).toBe("yzx")
  expect(ids(sorted(found, "price-asc"))).toBe("zyx")
})

it("leaves a warranty out until the PIM says who gives it", () => {
  const told = (...list: { code: string; name: string; value: string }[]) => specificationsOf({ metadata: { cetech_specifications: list } }).map((s) => s.code)
  const warranty = { code: "warranty", name: "Warranty", value: "2 years" }, power = { code: "power", name: "Power", value: "6 W" }
  expect(told(power, warranty)).toEqual(["power"])
  expect(told(power, warranty, { code: "warranty_by", name: "Warranty by", value: "The maker" })).toEqual(["power", "warranty", "warranty_by"])
})
