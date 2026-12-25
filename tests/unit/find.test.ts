import { describe, expect, it } from "vitest"
import { find, near, wordsOf } from "@/lib/find"

const goods = [
  { id: "paint", name: "Leyland Emulsion Paint 20L", brand: "LeyLand", more: ["White"], codes: ["LEY-20"] },
  { id: "brush", name: "Paint Brush 4 inch", brand: "Epica", more: ["Painting tools"], codes: ["17628"] },
  { id: "pump", name: "Compressor", brand: "Total", more: ["1.5 HP", "Pumps"], codes: ["TC-1"] },
  { id: "point", name: "Pointing trowel", brand: null, more: [], codes: [null] },
  { id: "gel", name: "Peinture émail", brand: null, more: [], codes: [] },
].map((g) => ({ id: g.id, words: wordsOf({ ...g, name: [g.name] }) }))
const ids = (typed: string) => find(goods, typed).list.map((g) => g.id)

describe("search", () => {
  it("finds a brand, whatever its capitals", () => expect(ids("leyland")).toEqual(["paint"]))
  it("finds one and many alike", () => { expect(ids("compressors")).toEqual(["pump"]); expect(ids("brushes")).toEqual(["brush"]); expect(ids("pump")).toEqual(["pump"]) })
  it("takes words in any order, and leaves small ones out", () => expect(ids("paint for the 20 l")).toEqual(["paint"]))
  it("finds the start of a word", () => expect(ids("emul")).toEqual(["paint"]))
  it("forgives a slip only when no product has the word as typed", () => { expect(ids("emulsoin")).toEqual(["paint"]); expect(ids("compresser")).toEqual(["pump"]); expect(ids("paint")).toEqual(["paint", "brush"]) })
  it("never forgives a number", () => expect(ids("21")).toEqual([]))
  it("finds a whole product code, with or without its dash, and nothing by a part of it", () => { expect(ids("ley20")[0]).toBe("paint"); expect(ids("17628")).toEqual(["brush"]); expect(ids("1762")).toEqual([]) })
  it("needs no accents", () => expect(ids("email peinture")).toEqual(["gel"]))
  it("says so when no product has every word", () => { expect(find(goods, "emulsion paint green")).toMatchObject({ partly: true, list: [{ id: "paint" }] }); expect(find(goods, "emulsion paint").partly).toBe(false) })
  it("passes over words that say nothing about a product", () => expect(find(goods, "compressor price in ghana")).toMatchObject({ partly: true, list: [{ id: "pump" }] }))
  it("needs both halves of a word like 20l", () => expect(ids("99l")).toEqual([]))
  it("finds nothing by nothing, or by strangers", () => { for (const q of ["", "!!", "zzzzzz", "xylophone banana", "wd40", "iphone 4"]) expect(ids(q), q).toEqual([]) })
  it("collects the words of a list once, not at every search", () => {
    let read = 0
    const list = goods.map((g) => ({ id: g.id, get words() { read++; return g.words } })), count = () => { read = 0; const found = find(list, "paint").list.map((x) => x.id); return { read, found } }
    const first = count(), again = count()
    expect(again.found).toEqual(first.found); expect(again.read).toBe(first.read - goods.length)
  })
  it("counts a swap of two letters as one slip", () => { expect(near("piant", "paint", 1)).toBe(true); expect(near("pant", "plaint", 1)).toBe(false) })
})
