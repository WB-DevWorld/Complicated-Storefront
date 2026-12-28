// What a product's page needs, asked of made-up products.
import { describe, expect, it } from "vitest"
import { FACTS, factsOf, GROUPS, leftFor, scoreOf, sumOf } from "../src/page-facts"

const full = { title: "Watering can, 10 litres", subtitle: "Light and rust free", description: "<p>" + "A true sentence about it. ".repeat(12) + "</p>", images: [1, 2, 3, 4].map((n) => ({ url: `https://p.test/${n}.jpg` })), categories: [{ id: "c" }],
  metadata: { cost: "secret-cost", cetech_brand: "Greenhand", cetech_key_features: { "en-GH": ["One", "Two", "Three"] }, cetech_specifications: ["capacity", "material", "height", "warranty"].map((code) => ({ code, name: code, value: "secret-value" })) },
  variants: [{ sku: "G-1", prices: [{ amount: 5, currency_code: "ghs" }] }] }

describe("what a product page needs", () => {
  it("counts a good product as complete, and an empty one as nothing", () => {
    expect(scoreOf(factsOf(full, 3))).toEqual({ good: FACTS.filter((f) => f.needed).length, of: FACTS.filter((f) => f.needed).length })
    expect(scoreOf(factsOf({}, null)).good).toBe(0)
  })
  it("says what is thin and why", () => {
    const f = factsOf({ ...full, title: "WATERING CAN 10 LITRES", description: "Short.", images: full.images.slice(0, 1) }, 0)
    expect([f.name!.state, f.description!.state, f.pictures!.state, f.stock!.state]).toEqual(["thin", "thin", "thin", "missing"])
    // A warranty that nobody gives is no promise.
    expect(f.warranty!.state).toBe("thin")
  })
  it("lets out no value, only whether it is there", () => expect(JSON.stringify(factsOf(full, 3))).not.toMatch(/secret|Greenhand|G-1/))
  it("bears odd answers", () => { for (const odd of [{ metadata: null }, { metadata: "x", variants: "y", images: 4 }, { metadata: { cetech_specifications: [null, "x"], cetech_key_features: ["a"] } }]) expect(Object.keys(factsOf(odd as never, null))).toHaveLength(FACTS.length) })
  it("puts the rarest needed part first", () => {
    const sums = sumOf([factsOf(full, 1), factsOf({ ...full, metadata: { ...full.metadata, cetech_key_features: undefined } }, 1)])
    expect(sums[0]).toMatchObject({ there: 1, all: 2, fact: { id: "features" } }); expect(sums.findIndex((x) => !x.fact.needed)).toBe(FACTS.filter((f) => f.needed).length)
  })
  it("counts what is left for each team, only parts that are needed", () => {
    expect(leftFor([factsOf(full, 3)]).every((t) => t.left === 0)).toBe(true)
    const left = leftFor([factsOf(full, 3), factsOf({}, null)]), needed = FACTS.filter((f) => f.needed)
    for (const t of left) expect(t.left, t.who).toBe(needed.filter((f) => f.who === t.who).length)
    expect(left.map((t) => t.left)).toEqual(left.map((t) => t.left).sort((a, b) => b - a)); expect(left.map((t) => t.who)).not.toContain("Nobody yet")
  })
  it("knows a picture of the product in use by its kind", () => {
    const marked = (kind: string) => factsOf({ ...full, metadata: { ...full.metadata, cetech_pictures: [{ url: "https://p.test/1.jpg", kind }] } }, 3).in_use!.state
    expect([marked("in_use_image"), marked("front_view")]).toEqual(["there", "missing"])
  })
  it("has every part in a group, once", () => { expect(new Set(FACTS.map((f) => f.id)).size).toBe(FACTS.length); for (const g of GROUPS) expect(FACTS.some((f) => f.group === g)).toBe(true) })
})
