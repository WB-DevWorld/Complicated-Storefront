import { describe, expect, it } from "vitest"
import { linesOf, search } from "@/components/catalogue/lines"
import { apart, say } from "@/components/catalogue/said"
import type { Entry } from "@/lib/catalogue"
import { wordsOf } from "@/lib/find"

/** A line, what to search for, and how many. `null`: it doesn't say so for certain, so the shop takes one and says that. */
const english: [string, string, number | null][] = [
  ["2 bags cement", "cement", 2],
  ["2 bags of cement", "cement", 2],
  ["5m tape x1", "5m tape", 1],
  ["3 paint brush 2 inch", "paint brush 2 inch", 3],
  ["2 inch nails", "2 inch nails", null],
  ["2 2 inch brush", "2 inch brush", 2],
  ["6 W bulb", "6 W bulb", null],
  ["10 6W bulbs", "6W bulbs", 10],
  ["10 x 6W bulb", "6W bulb", 10],
  ["5 L emulsion paint", "5 L emulsion paint", null],
  ["1.5 mm cable", "1.5 mm cable", null],
  ["3 rolls 1.5mm cable", "1.5mm cable", 3],
  ["1.5mm cable 3 rolls", "1.5mm cable", 3],
  ["1.5 mm² cable x 4", "1.5 mm2 cable", 4],
  ["50kg cement 2 bags", "50kg cement", 2],
  ["cement 10", "cement", 10],
  ["Cement - 10", "Cement", 10],
  ["cement: 4", "cement", 4],
  ["cement (2)", "cement", 2],
  ["cement (2 bags)", "cement", 2],
  ["cement, 2", "cement", 2],
  ["cement qty 6", "cement", 6],
  ["Qty: 6 cement", "cement", 6],
  ["2x cement", "cement", 2],
  ["x2 cement", "cement", 2],
  ["2 X bags cement", "cement", 2],
  ["paint 5L x 2", "paint 5L", 2],
  ["4pcs door hinge 4\"", "door hinge 4\"", 4],
  ["2nos angle grinder", "angle grinder", 2],
  ["two bags of cement", "cement", 2],
  ["a bag of cement", "cement", 1],
  ["one inch nail", "1 inch nail", null],
  ["2x4 timber", "2x4 timber", null],
  ["2 x 4 timber", "2 x 4 timber", null],
  ["2 x 5m tape", "2 x 5m tape", null],
  ["bolt 12 x 100", "bolt 12 x 100", null],
  ["M8 x 40 bolt", "M8 x 40 bolt", null],
  ["bolt M8 x 40", "bolt M8 x 40", null],
  ["tile 60 cm x 60", "tile 60 cm x 60", null],
  ["tile 60cm x 60cm 12 boxes", "tile 60cm x 60cm", 12],
  ["1/2 inch pipe", "1/2 inch pipe", null],
  ["1 1/2 inch elbow", "1 1/2 inch elbow", null],
  ["3/4 elbow x 5", "3/4 elbow", 5],
  ["½ inch elbow, 6", "1/2 inch elbow", 6],
  ["4 way extension", "4 way extension", null],
  ["2 13 amp socket", "13 amp socket", 2],
  ["13A plug x3", "13A plug", 3],
  ["gloves size 10", "gloves size 10", null],
  ["gloves size 10, 2 pairs", "gloves size 10", 2],
  ["pack of 10 brushes", "pack of 10 brushes", null],
  ["2 boxes of 100 screws", "100 screws", 2],
  ["1 dozen brushes", "brushes", null],
  ["10 pack batteries", "10 pack batteries", null],
  ["2 packs batteries", "batteries", 2],
  ["1000 blocks", "blocks", 1000],
  ["1 000 blocks", "1 000 blocks", null],
  ["elbow 90 4", "elbow 90 4", null],
  ["Pls 2 bags cement", "cement", 2],
  ["Good morning, I need 3 rollers please", "rollers", 3],
  ["- 2 bags cement", "cement", 2],
  ["3. 2 bags cement", "cement", 2],
  ["2 bags cement @ 95", "cement", 2],
  ["2 bags cement GHS 190", "cement", 2],
  ["[12:03, 25/12/2026] Somebody: 2 bags cement", "cement", 2],
  ["white paint", "white paint", null],
  ["cable 2.5", "cable 2.5", null],
  ["cable 2,5", "cable 2,5", null],
  ["0 cement", "cement", null],
]
const french: [string, string, number | null][] = [
  ["2 sacs de ciment", "ciment", 2],
  ["deux sacs de ciment", "ciment", 2],
  ["3 pinceaux 5 cm", "pinceaux 5 cm", 3],
  ["1 pot de peinture blanche 20 L", "peinture blanche 20 L", 1],
  ["ruban 5 m x2", "ruban 5 m", 2],
  ["câble 1,5 mm² 3 rouleaux", "câble 1,5 mm2", 3],
  ["câble 1,5 mm²", "câble 1,5 mm2", null],
  ["ampoule 6 W", "ampoule 6 W", null],
  ["ampoule 6 W : 4", "ampoule 6 W", 4],
  ["Bonjour, je voudrais 4 rouleaux de ruban svp", "ruban", 4],
  ["une boîte de vis", "vis", 1],
  ["clou 2 pouces", "clou 2 pouces", null],
  ["vis qté 200", "vis", 200],
]

describe("a line of a shopping list", () => {
  it.each(english)("in English: %s", (line, words, quantity) => expect(say(line)).toMatchObject({ words, quantity }))
  it.each(french)("in French: %s", (line, words, quantity) => expect(say(line)).toMatchObject({ words, quantity }))
  it("finds nothing to look for in a greeting, a sign or nothing", () => { for (const x of ["Good morning", "Thanks", "👍", "---", ""]) expect(say(x), x).toBeNull() })
  it("keeps the container for a product that has it in its name, and marks a number that may belong to the name", () => {
    expect(say("2 box files")).toMatchObject({ words: "files", boxed: "box files" })
    expect(say("tin 3")).toMatchObject({ words: "tin", quantity: 3, doubt: { pair: ["tin", "3"], all: "tin 3" } })
    expect(say("3 wheel barrow")).toMatchObject({ quantity: 3, doubt: { pair: ["3", "wheel"], all: "3 wheel barrow" } })
  })
  it("reads several things on one line, when each says how many", () => {
    expect(apart("2 bags cement, 3 brushes and 5 rollers")).toEqual(["2 bags cement", "3 brushes", "5 rollers"])
    for (const one of ["nut and bolt 5", "T12, 2", "12093, 2", "paint 5L, 2", "câble 1,5 mm", "white, matt paint"]) expect(apart(one)).toEqual([one])
  })
  it("stays quick with a line made to be slow", () => { const start = Date.now(); for (const x of ["1 ".repeat(50), "x".repeat(100), "((((( ".repeat(16), "a, ".repeat(33), " -".repeat(50), "1x".repeat(50)]) { say(x); apart(x) } expect(Date.now() - start).toBeLessThan(200) })
})

describe("a line and what the shop sells", () => {
  const goods = ["Portland Cement 50 kg", "Paint Brush 2 inch", "Paint Brush 4 inch", "Insulating Tape 5 m", "LED Bulb 6 W", "Box File A4", "Metal File 8 inch", "3 Wheel Barrow", "Tin 3", "Tool Bag", "Ciment blanc 25 kg"]
    .map((title) => ({ id: title, title, words: wordsOf({ name: [title], more: [], codes: [] }) }) as unknown as Entry)
  const first = (line: string) => { const { list, quantity, close } = search(goods, say(line)!); return [list[0]?.id, quantity, close] }
  it.each<[string, string | undefined, number | null, boolean]>([
    ["2 bags cement", "Portland Cement 50 kg", 2, false], ["5m tape x1", "Insulating Tape 5 m", 1, false], ["3 paint brush 2 inch", "Paint Brush 2 inch", 3, false], ["3 paint brushes 4\"", "Paint Brush 4 inch", 3, false],
    ["10 6W bulbs", "LED Bulb 6 W", 10, false], ["2 box files", "Box File A4", 2, false], ["3 tool bags", "Tool Bag", 3, false], ["2 sacs de ciment blanc", "Ciment blanc 25 kg", 2, false],
    // The number is part of the name, or may be: then it is one.
    ["3 wheel barrow", "3 Wheel Barrow", null, false], ["tin 3", "Tin 3", null, false], ["paint brush 4", "Paint Brush 4 inch", null, false], ["2 3 wheel barrow", undefined, null, false],
    ["green cement 2 bags", "Portland Cement 50 kg", 2, true], ["2 bags zzzz", undefined, 2, false],
  ])("%s", (line, id, quantity, close) => { const [a, b, c] = first(line); if (line !== "2 3 wheel barrow") expect(a).toBe(id); expect(b).toBe(quantity); if (id) expect(c).toBe(close) })
  it("reads so many lines, so long, and never half a number", () => {
    expect(linesOf(" a \n\n b ")).toEqual({ lines: ["a", "b"], more: false })
    expect(linesOf(Array(60).fill("x").join("\n"))).toMatchObject({ more: true }); expect(linesOf(Array(60).fill("x").join("\n")).lines).toHaveLength(50)
    expect(linesOf(`${"cement ".repeat(14)}123456`).lines[0]).toBe("cement ".repeat(14).trim()); expect(linesOf("word ".repeat(2000)).more).toBe(true)
  })
})
