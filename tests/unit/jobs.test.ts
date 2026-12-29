import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { areaOf, cheapest, coverage, holds, needOf, readRoom, roughly, size } from "@/commerce/job-amounts"
import { coverageOf, heldBy, kindsOf, offersFor } from "@/commerce/job-list"
import { parseStorefronts } from "@/lib/config"
import type { Product, Variant } from "@/lib/medusa"
import { merge } from "@/lib/published"
import { jobSettings } from "@/settings/jobs"

const jobs = jobSettings.parse(JSON.parse(readFileSync("docs/architecture/job-lists/examples.json", "utf8")))
const [paint, tiles] = jobs as [typeof jobs[0], typeof jobs[0]], part = (name: string) => [...paint!.parts, ...tiles!.parts].find((p) => p.name === name)!
const pack = (id: string, holds: number, price: number, most = 100) => ({ id, holds, cost: (n: number) => n * price, most })
const roomOf = (s: Record<string, string>) => readRoom(paint!, s).room!

describe("what somebody types", () => {
  it("reads sizes as people write them, and asks again rather than guess", () => {
    for (const [text, n] of [["4", 4], ["4.5", 4.5], ["4,5", 4.5], [" 4.5 m ", 4.5], ["12 m²", 12]] as const) expect(size(text, 50), text).toBe(n)
    for (const text of ["0", "-4", "abc", "4e3", "1e9", "4.5.5", "1,200", "51", "Infinity", "NaN", "4 ft", "<b>"]) expect(size(text, 50), text).toBeNull()
    expect(size("  ", 50)).toBeUndefined(); expect(size(undefined, 50)).toBeUndefined()
  })
  it("knows a first visit from a form sent empty", () => {
    expect(readRoom(paint!, {})).toEqual({ asked: false, faults: {} })
    expect(readRoom(paint!, { doors: "1" }).asked).toBe(false)
    expect(readRoom(paint!, { length: "", width: "", doors: "1" })).toEqual({ asked: true, faults: { length: "empty" } })
  })
  it("names each box that is wrong", () => {
    expect(readRoom(paint!, { length: "5", width: "x" }).faults).toEqual({ width: "number", height: "empty" })
    expect(readRoom(paint!, { length: "5", width: "4", height: "3", doors: "1.5", windows: "-1", coats: "9" }).faults).toEqual({ doors: "number", windows: "number", coats: "number" })
    // A ceiling can't be counted from the area of the walls.
    expect(readRoom(paint!, { area: "40", ceiling: "1" }).faults).toEqual({ length: "empty", width: "empty" })
    expect(readRoom(paint!, { length: "1", width: "1", height: "1", doors: "3" }).faults).toEqual({ doors: "openings" })
  })
  it("counts the walls, without doors and windows, and the ceiling only when asked", () => {
    const plain = roomOf({ length: "5", width: "4", height: "2.5", doors: "1", windows: "2" })
    expect(plain.walls).toBeCloseTo(45 - 1.9 - 2.8); expect(plain.ceiling).toBeUndefined(); expect(areaOf(plain, "ceiling")).toBe(0); expect(plain.coats).toBe(2)
    const whole = roomOf({ length: "5", width: "4", height: "2,5", ceiling: "1", coats: "3" })
    expect(areaOf(whole, "both")).toBe(65); expect(whole.coats).toBe(3)
  })
  it("takes a typed area before the measures, and doesn't know a floor from it", () => {
    expect(roomOf({ area: "30", length: "5", width: "4", height: "2.5" })).toMatchObject({ walls: 30, floor: 20, typed: true })
    expect(areaOf(roomOf({ area: "30" }), "floor")).toBeUndefined()
  })
  it("asks a floor job for a floor", () => {
    expect(readRoom(tiles!, { length: "4", width: "3" }).room).toMatchObject({ floor: 12, coats: 1 }); expect(readRoom(tiles!, { area: "15", coats: "9", doors: "x" }).room).toMatchObject({ floor: 15, coats: 1 })
  })
})

describe("how much it takes", () => {
  it("reads how far a product goes, and of a range the lower end", () => {
    expect(coverage("12 m² per l")).toEqual({ m2: 12, per: "L" }); expect(coverage("Up to 13 m²/L")).toEqual({ m2: 13, per: "L" })
    expect(coverage("10-12 m² par litre")).toEqual({ m2: 10, per: "L" }); expect(coverage("1,44 m² per pack")).toEqual({ m2: 1.44, per: "pack" }); expect(coverage("0.25 m2 per kg")).toEqual({ m2: 0.25, per: "kg" })
    for (const text of ["12", "good", "400 sq ft per gallon", "0 m² per l", "5000 m² per l", "12 m² per lorry"]) expect(coverage(text), text).toBeUndefined()
  })
  it("reads what a tin holds, and nothing where a text names two sizes", () => {
    for (const [text, n] of [["4L", 4], ["20 Litres", 20], ["750 ml", 0.75], ["1 gallon", 3.785]] as const) expect(holds(text, "L"), text).toBeCloseTo(n)
    expect(holds("5kg", "kg")).toBe(5); for (const text of ["5kg", "White", "4L or 20L"]) expect(holds(text, "L"), text).toBeUndefined()
  })
  it("uses the product's own figure, and says so when it had to assume one", () => {
    const room = roomOf({ area: "40" }), { amount } = part("paint")
    expect(needOf(paint!, amount, room)).toEqual({ amount: 8.8, unit: "L", area: 40, coats: 2, covers: 10, by: "assumed" })
    expect(needOf(paint!, amount, room, { m2: 12, per: "L" })).toMatchObject({ amount: 7.3, covers: 12, by: "product" })
    expect(needOf(paint!, amount, room, { m2: 12, per: "kg" })).toMatchObject({ covers: 10, by: "assumed" })
    expect(needOf(paint!, part("primer").amount, room)).toMatchObject({ amount: 5.5, coats: 1, covers: 8 })
    expect(needOf(paint!, amount, room, { m2: 4, per: "pack" })).toMatchObject({ amount: 88, unit: "m²" })
  })
  it("counts pieces by area, and says when the area is not known", () => {
    expect(needOf(paint!, part("tape").amount, roomOf({ area: "81" }))).toEqual({ amount: 3, unit: "piece" }); expect(needOf(paint!, part("tape").amount, roomOf({ area: "80" }))).toMatchObject({ amount: 2 })
    expect(needOf(paint!, part("sheet").amount, roomOf({ area: "80" }))).toBeUndefined(); expect(needOf(paint!, { by: "area", of: "ceiling", unit: "L" }, roomOf({ area: "80" }))).toBe(0)
  })
  it("never prints more than it knows", () => { expect([7.3, 7.5, 0.1, 12.2, 20].map(roughly)).toEqual([7.5, 7.5, 0.5, 13, 20]) })
})

describe("which packs", () => {
  const counts = (packs: ReturnType<typeof pack>[], need: number) => { const c = cheapest(packs, need); return c && [Object.fromEntries(c.packs.map((p) => [p.id, p.count])), c.cost] }
  it("finds the cheapest set that is enough, not the fewest tins or the largest", () => {
    expect(counts([pack("s", 1, 20), pack("m", 4, 60), pack("l", 20, 200)], 8.8)).toEqual([{ s: 1, m: 2 }, 140])
    expect(counts([pack("s", 1, 20), pack("m", 4, 60), pack("l", 20, 200)], 14)).toEqual([{ l: 1 }, 200])
    // A large tin that costs more a litre than small ones.
    expect(counts([pack("m", 5, 50), pack("l", 10, 130)], 10)).toEqual([{ m: 2 }, 100])
  })
  it("never offers more than is in stock, and says when there is not enough", () => {
    expect(counts([pack("m", 4, 60, 2), pack("l", 20, 500)], 9)).toEqual([{ l: 1 }, 500]); expect(cheapest([pack("m", 4, 60, 2)], 9)).toBeNull(); expect(cheapest([], 9)).toBeNull(); expect(cheapest([pack("m", 4, 60, 0)], 1)).toBeNull()
  })
  it("leaves less over when two sets cost the same, then takes fewer packs", () => {
    expect(counts([pack("a", 5, 50), pack("b", 8, 50)], 4)).toEqual([{ a: 1 }, 50]); expect(counts([pack("a", 1, 10), pack("b", 5, 50)], 5)).toEqual([{ b: 1 }, 50])
  })
  it("counts prices for many", () => { expect(cheapest([{ id: "a", holds: 1, cost: (n) => n * (n >= 10 ? 5 : 10), most: 100 }, pack("b", 5, 30)], 10)).toMatchObject({ cost: 50, packs: [{ id: "a", count: 10 }] }) })
  it("agrees with trying everything", () => {
    let seed = 7; const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let i = 0; i < 300; i++) {
      const packs = [0, 1, 2].map((k) => pack(String(k), [0.75, 1, 2.5, 4, 5, 18.9, 20][random(7)]!, 5 + random(200), 1 + random(6))), need = (1 + random(300)) / 10
      let best = Infinity
      for (let a = 0; a <= packs[0]!.most; a++) for (let b = 0; b <= packs[1]!.most; b++) for (let c = 0; c <= packs[2]!.most; c++) if (a * packs[0]!.holds + b * packs[1]!.holds + c * packs[2]!.holds >= need - 1e-9) best = Math.min(best, packs[0]!.cost(a) + packs[1]!.cost(b) + packs[2]!.cost(c))
      expect(cheapest(packs, need)?.cost ?? Infinity, JSON.stringify([packs, need])).toBeCloseTo(best, 6)
    }
  })
  it("is quick and enough for the largest hall and the smallest tin, and refuses nonsense", () => {
    const start = performance.now(), got = cheapest([pack("s", 0.05, 1, 1e5), pack("m", 0.75, 14, 1e5), pack("l", 18.9, 300, 1e5)], 4400)!
    expect(got.gives).toBeGreaterThanOrEqual(4400); expect(performance.now() - start).toBeLessThan(1500)
    expect(cheapest([pack("s", 0.001, 1, 1e7)], 4400)!.gives).toBeGreaterThanOrEqual(4400)
    for (const need of [0, -1, NaN, Infinity]) expect(cheapest([pack("m", 4, 60)], need)).toBeNull()
    for (const size of [0, -4, NaN, Infinity]) expect(cheapest([pack("m", size, 60)], 4)).toBeNull()
  })
})

const variant = (id: string, title: string, amount: number | undefined, stock: number, more: Partial<Variant> = {}): Variant => ({ id, title, sku: id, manage_inventory: true, allow_backorder: false, inventory_quantity: stock, ...(amount === undefined ? {} : { calculated_price: { calculated_amount: amount, currency_code: "ghs" } }), ...more })
const product = (handle: string, variants: Variant[], more: Partial<Product> = {}): Product => ({ id: handle, title: handle, handle, description: null, thumbnail: null, metadata: null, variants, ...more })

describe("the shop's own products", () => {
  const [shop] = parseStorefronts(JSON.parse(readFileSync("config/test.json", "utf8"))), room = roomOf({ area: "40" })
  const offers = (list: Product[], name = "paint", r = room) => offersFor(shop!, "gh", "ghs", paint!, part(name), r, list)
  const options = (size: string, colour: string) => ({ options: [{ option_id: "s", value: size }, { option_id: "c", value: colour }] })

  it("never fills one need with two colours", () => {
    const p = product("matt", [variant("w4", "4L / White", 60, 9, options("4L", "White")), variant("r4", "4L / Red", 50, 2, options("4L", "Red")), variant("w20", "20L / White", 150, 9, options("20L", "White"))], { options: [{ id: "s", title: "Size" }, { id: "c", title: "Colour" }] })
    expect([...kindsOf(p, p.variants, "L").keys()]).toEqual(["White", "Red"])
    // Two red tins hold 8 litres, and it takes 8.8.
    expect(offers([p]).offers.map((o) => [o.key, o.lines.map((l) => [l.v.id, l.count]), o.cost])).toEqual([["matt|White", [["w20", 1]], 150]])
  })
  it("starts with the shop's own choice, then goes by price", () => {
    const list = [product("dear", [variant("d", "10L", 300, 5)]), product("cheap", [variant("c", "10L", 100, 5)]), product("ours", [variant("OUR-1", "10L", 200, 5)])]
    expect(offers(list).offers.map((o) => o.key)).toEqual(["cheap", "ours", "dear"])
    const own = { ...part("paint"), from: { codes: ["our-1"], categories: [], having: [] } }
    expect(offersFor(shop!, "gh", "ghs", paint!, own, room, list).offers.map((o) => o.key)).toEqual(["ours", "cheap", "dear"])
  })
  it("says why there is nothing: not sold, none left, not enough, or no size on the tin", () => {
    const why = (list: Product[], name?: string) => { const r = offers(list, name); return [r.missing, r.see?.handle, r.offers.length] }
    expect(why([])).toEqual(["none", undefined, 0]); expect(why([product("a", [variant("a", "4L", 60, 0)])])).toEqual(["out", "a", 0]); expect(why([product("a", [variant("a", "4L", undefined, 9)])])).toEqual(["out", "a", 0])
    expect(why([product("a", [variant("a", "4L", 60, 2)])])).toEqual(["few", "a", 0]); expect(why([product("a", [variant("a", "One", 60, 2)])])).toEqual(["unknown", "a", 0]); expect(why([], "sheet")).toEqual(["unsized", undefined, 0])
  })
  it("reads coverage and contents from the PIM's facts, and packs of tins", () => {
    const facts = [{ code: "coverage", name: "Spread", value: "12", unit: "m² per l" }, { code: "net_volume", name: "Contents", value: 5, unit: "l" }]
    const p = product("a", [variant("a", "Default", 60, 9)], { metadata: { cetech_specifications: facts } })
    expect(coverageOf(p)).toEqual({ m2: 12, per: "L" }); expect(heldBy(p, p.variants[0]!, "L")).toBe(5)
    expect(offers([p]).offers[0]).toMatchObject({ need: { amount: 7.3, by: "product" }, lines: [{ count: 2 }], gives: 10 })
    expect(heldBy(p, variant("b", "4L", 60, 9, { metadata: { cetech_units_in_pack: 4 } }), "L")).toBe(16)
    const box = [{ code: "coverage", name: "Coverage", value: "1.5", unit: "m² per pack" }]
    expect(coverageOf(product("t", [variant("t", "Box", 90, 9)], { metadata: { cetech_specifications: box } }))).toEqual({ m2: 1.5, per: "pack" })
    expect(coverageOf(product("t", [variant("t", "4L", 90, 9), variant("u", "20L", 90, 9)], { metadata: { cetech_specifications: box } }))).toBeUndefined()
  })
  it("counts tiles in boxes, with some to spare", () => {
    const p = product("tile", [variant("t", "Box", 90, 50)], { metadata: { cetech_specifications: [{ code: "coverage", name: "Coverage", value: "1.5", unit: "m² per pack" }] } })
    expect(offersFor(shop!, "gh", "ghs", tiles!, part("tiles"), readRoom(tiles!, { length: "4", width: "3" }).room!, [p]).offers[0]).toMatchObject({ need: { amount: 13.2, unit: "m²" }, lines: [{ count: 9 }], cost: 810 })
  })
  it("offers nothing that may not leave the country", () => {
    const from = { ...shop!, medusa: { ...shop!.medusa, shipsFrom: "gh" } }, p = product("a", [variant("a", "10L", 60, 9)])
    expect(offersFor(from, "us", "ghs", paint!, part("paint"), room, [p])).toMatchObject({ offers: [], missing: "away", see: p })
  })
})

describe("the record", () => {
  const [north] = JSON.parse(readFileSync("config/test.json", "utf8"))
  it("has no job until a shop's record names one", () => { expect(parseStorefronts([north])[0]!.jobs).toEqual([]) })
  it("refuses a job that can't be counted", () => {
    const bad = (change: (j: any) => void) => { const j = structuredClone(JSON.parse(readFileSync("docs/architecture/job-lists/examples.json", "utf8"))); change(j); return jobSettings.safeParse(j).error?.issues[0]?.message }
    expect(bad((j) => (j[1].name = "paint-a-room"))).toBe("Two jobs are called paint-a-room"); expect(bad((j) => (j[0].parts[1].name = "paint"))).toBe("Two parts of paint-a-room are called paint")
    expect(bad((j) => (j[0].parts[0].from = {}))).toBe("name a category or a product code"); expect(bad((j) => delete j[1].parts[1].amount.covers)).toBe("say how many m² one kg covers")
    expect(bad((j) => (j[1].parts[0].amount.of = "walls"))).toMatch(/must go by the floor/); expect(bad((j) => (j[0].name = "a/b"))).toBeDefined()
  })
  it("keeps the file's jobs when the dashboard, which has no form for them, publishes the shop", () => {
    for (const name of ["MEDUSA_URL", "NORTH_KEY", "NORTH_EDGE_KEY"]) vi.stubEnv(name, "test-only")
    const ours = parseStorefronts([{ ...north, jobs: JSON.parse(readFileSync("docs/architecture/job-lists/examples.json", "utf8")) }]), { list } = merge(ours, ours, { storefronts: [{ ...north, name: "New" }], drafts: [] })
    expect(list[0]!.name).toBe("New"); expect(list[0]!.jobs.map((j) => j.name)).toEqual(["paint-a-room", "tile-a-floor"])
  })
})
