import { expect, it } from "vitest"
import { bySize, type Entry, facetsOf, matches, narrowed, type Version, withCodes } from "@/lib/catalogue"

const version = (id: string, colour: string, size: string, price: number, inStock = true, sale = false): Version => ({ id, price, inStock, sale, facts: [{ name: "Colour", value: colour }, { name: "Size", value: size }] })
const entry = (id: string, more: Partial<Entry>): Entry => ({ id, title: id, created: "", categories: [], collection: null, brand: null, specifications: [], price: 10, inStock: true, words: {} as Entry["words"], ...more })
const shirt = entry("shirt", { price: 10, versions: [version("rm", "Red", "M", 10, false), version("rl", "Red", "L", 12), version("bm", "Blue", "M", 30)] })
const mug = entry("mug", { price: 5, specifications: [{ code: "colour", name: "colour", value: "Red" }] })
const list = withCodes(structuredClone([shirt, mug])), found = (f: Parameters<typeof matches>[1]) => list.filter((e) => matches(e, f)).map((e) => e.id)
const counts = (f: Parameters<typeof matches>[1], key: string) => Object.fromEntries(facetsOf(list, f).specifications.find((s) => s.key === key)!.values.map((v) => [v.value, v.count]))

it("asks one version for everything, so nothing is found in a size that is sold out", () => {
  expect(found({ specifications: { colour: ["Red"], Size: ["M"] } })).toEqual(["shirt"])
  expect(found({ specifications: { colour: ["Red"], Size: ["M"] }, inStock: true })).toEqual([])
  expect(found({ specifications: { Size: ["M"] }, inStock: true })).toEqual(["shirt"])
  expect(found({ specifications: { colour: ["Blue"], Size: ["L"] } })).toEqual([])
  expect(found({ specifications: { colour: ["Red"] }, minPrice: 20 })).toEqual([])
  expect(found({ specifications: { Size: ["M"] }, sale: true })).toEqual([])
})
it("knows the price and stock of the versions that fit", () => {
  const blue = narrowed(list[0]!, { specifications: { colour: ["Blue"] } })!, sold = narrowed(list[0]!, { specifications: { colour: ["Red"], Size: ["M"] } })!
  expect([blue.price, blue.inStock, blue.versions!.map((v) => v.id)]).toEqual([30, true, ["bm"]]); expect(sold.inStock).toBe(false)
})
it("has one filter for a colour that is a choice here and a detail there", () => {
  expect(found({ specifications: { colour: ["Red"] } })).toEqual(["shirt", "mug"])
  expect(facetsOf(list, {}).specifications.map((s) => s.key)).toEqual(["Size", "colour"].reverse())
  expect(counts({}, "colour")).toEqual({ Red: 2, Blue: 1 })
  // Two details of one name: nobody can say which of them is meant, so the choice keeps its own name.
  const two = withCodes([structuredClone(shirt), mug, entry("lamp", { specifications: [{ code: "light_colour", name: "Colour", value: "White" }] })])
  expect(two[0]!.versions![0]!.facts[0]).toEqual({ name: "Colour", value: "Red" })
})
it("counts a choice only where a version has it with every other filter", () => {
  expect(counts({ specifications: { colour: ["Red"] } }, "Size")).toEqual({ M: 1, L: 1 })
  expect(counts({ specifications: { colour: ["Red"] }, inStock: true }, "Size")).toEqual({ L: 1 })
  expect(counts({ specifications: { colour: ["Red"] }, inStock: true }, "colour")).toEqual({ Red: 2, Blue: 1 })
  expect(counts({ inStock: true }, "Size")).toEqual({ M: 1, L: 1 })
  expect(counts({ minPrice: 20 }, "colour")).toEqual({})
})
it("puts sizes from small to large, and leaves the rest in its order", () => {
  const order = (...v: string[]) => bySize(v.map((value) => ({ value, count: 1 }))).map((x) => x.value)
  expect(order("L", "S", "XL", "M")).toEqual(["S", "M", "L", "XL"]); expect(order("20 V", "3.6 V", "12 V")).toEqual(["3.6 V", "12 V", "20 V"])
  expect(order("1 L", "500 ml")).toEqual(["1 L", "500 ml"]); expect(order("Red", "Blue")).toEqual(["Red", "Blue"])
})
