import { describe, expect, it } from "vitest"
import { shortOf, toldBy } from "@/themes/atlas/told"

const read = (...points: string[]) => Object.fromEntries(toldBy(points, "en").map((t) => [t.name, t.value]))

describe("facts from a product's own list", () => {
  it("reads lines whose meaning is plain, in the line's own words", () => {
    expect(read("6 W, 540 lumens", "Pin base (B22)", "White light", "180 to 260 V", "Rated life up to 20,000 hours", "1 year warranty, as printed on the box"))
      .toEqual({ Power: "6 W", Light: "540 lumens", Voltage: "180 to 260 V", Warranty: "1 year, as printed on the box" })
    expect(read("5 m (16 ft) long", "Metric and inch markings", "Wrist strap")).toEqual({ Length: "5 m (16 ft)" })
    expect(read("For roof joints and overlaps, gutter joints and flashings", "Peel and stick", "2 inches wide", "Made in Italy"))
      .toEqual({ Application: "Roof joints and overlaps, gutter joints and flashings", Width: "2 inches", "Made in": "Italy" })
    expect(read("Sizes: 1.5, 2, 2.5, 3, 4, 5, 6, 8 and 10 mm", "Chrome vanadium steel (CR-V)", "Holder included"))
      .toEqual({ Sizes: "1.5, 2, 2.5, 3, 4, 5, 6, 8 and 10 mm", Material: "Chrome vanadium steel (CR-V)", Included: "Holder" })
    expect(read("2 inch (50 mm) wide", "Bristles 51 mm long")).toEqual({ Width: "2 inch (50 mm)", Bristles: "51 mm long" })
  })
  it("leaves out what it would have to guess", () => {
    expect(read("Durable and reliable", "Works with steel pipes and brass taps", "No warranty", "Up to 2 years of use", "Handles 20 people", "Made to last", "12 V battery not included")).toEqual({})
    expect(read("Batteries not included")).toEqual({})
  })
  it("names the facts in the shop's language and keeps the first of two", () => {
    expect(toldBy(["2 years warranty", "3 years warranty"], "fr")).toEqual([{ name: "Garantie", value: "2 years" }])
  })
  it("puts three or four short lines under drawings, or none", () => {
    expect(shortOf(["Steel", "Soft close"])).toEqual([])
    expect(shortOf(["Steel", "Soft close", "2 hinges (1 pair)", "For kitchen cabinets and other furniture doors"])).toHaveLength(3)
  })
})
