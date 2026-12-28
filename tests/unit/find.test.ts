import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { find, inOtherWords, meant, near, wordsOf } from "@/lib/find"
import { searchSettings } from "@/settings/search"

const goods = [
  { id: "paint", name: "Leyland Emulsion Paint 20L", brand: "LeyLand", more: ["White"], codes: ["LEY-20"] },
  { id: "brush", name: "Paint Brush 4 inch", brand: "Epica", more: ["Painting tools"], codes: ["17628"] },
  { id: "pump", name: "Compressor", brand: "Total", more: ["1.5 HP", "Pumps"], codes: ["TC-1"] },
  { id: "point", name: "Pointing trowel", brand: null, more: [], codes: [null] },
  { id: "gel", name: "Peinture émail", brand: null, more: [], codes: [] },
].map((g) => ({ id: g.id, words: wordsOf({ ...g, name: [g.name] }) }))
const ids = (typed: string) => find(goods, typed).list.map((g) => g.id)

describe("search", () => {
  it("says a search in the shop's other words, for an index that doesn't know them", () => {
    const groups = [["spanner", "wrench"], ["mobile phone", "handset", "cell phone"]]
    expect(inOtherWords("ring spanners", groups)).toEqual(["wrench ring"]); expect(inOtherWords("Mobile phone case", groups)).toEqual(["handset case", "cell phone case"])
    expect([inOtherWords("phone", groups), inOtherWords("", groups), inOtherWords("spanner", [])]).toEqual([[], [], []])
  })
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
  it("doesn't go through the products again for each word that means the same", () => {
    let read = 0
    const words = Array.from({ length: 10 }, (_, i) => `word${"abcdefghij"[i]}`), list = goods.map((g) => ({ ...g, get words() { read++; return g.words } }))
    const groups = Array.from({ length: 50 }, (_, g) => Array.from({ length: 12 }, (_, i) => (i ? "paint brush" : `${words[g % 9]} ${words[g % 9 + 1]}`)))
    read = 0; expect(find(list, words.join(" "), groups).list.map((x) => x.id)).toEqual(["brush"]); expect(read).toBeLessThan(goods.length * 15)
  })
  it("counts a swap of two letters as one slip", () => { expect(near("piant", "paint", 1)).toBe(true); expect(near("pant", "plaint", 1)).toBe(false) })
})

const make = (id: string, name: string, more: string[] = []) => ({ id, words: wordsOf({ name: [name], brand: null, more, codes: [] }) })
const tools = [make("claw", "Claw Hammer 500g"), make("sledge", "Sledge Hammer 5kg"), make("wrench", "Adjustable Wrench 10 inch"), make("tap", "Garden Tap"), make("tape", "Masking Tape"), make("cut", "Cut-off Wheel 115mm"), make("grind", "Grinding Disc 115mm"), make("plier", "Combination Pliers")]
const same = [["spanner", "wrench"], ["cutting disc", "cut off wheel"], ["disc", "disk"], ["Sledgehammer", "sledge hammer"], ["tap", "faucet"]]
const got = (typed: string, items = tools) => find(items, typed, same).list.map((g) => g.id)

describe("words that mean the same", () => {
  it("finds a hammer by a slip, with or without them", () => { expect(find(tools, "hamer").list.map((g) => g.id)).toEqual(["claw", "sledge"]); expect(got("claw hamer")).toEqual(["claw"]) })
  it("finds a wrench by spanner, one or many, with a slip, and with other words", () => {
    expect(find(tools, "spanner").list).toEqual([])
    for (const q of ["spanner", "Spanners", "spaner", "adjustable spanner", "spanner 10 inch"]) expect(got(q), q).toEqual(["wrench"])
    expect(find(tools, "spanner 12 inch", same)).toMatchObject({ partly: true, list: [{ id: "wrench" }] })
  })
  it("takes a phrase whole, in its order", () => {
    expect(got("cutting disc")).toEqual(["cut"]); expect(got("cutting disc 115mm")).toEqual(["cut"]); expect(got("sledgehammer")).toEqual(["sledge"]); expect(got("grinding disk")).toEqual(["grind"])
    expect(find(tools, "cutting", same).list).toEqual([])
  })
  it("lends whole words only: a faucet is a tap, and never a tape", () => expect(got("faucet")).toEqual(["tap"]))
  it("puts what has the word as typed first, wherever it stands", () => {
    const both = [make("w", "Wrench Wrench Spare"), make("s", "Tool set", ["Spanner"]), make("p", "Superspanners")]
    expect(got("spanner", both)).toEqual(["p", "s", "w"]); expect(got("wrench", both)).toEqual(["w", "s"])
  })
  it("leaves words alone that aren't the same", () => { expect(got("pincers")).toEqual([]); expect(got("plier")).toEqual(["plier"]) })
  it("refuses a group of one, and words without a letter", () => {
    for (const bad of [[["spanner"]], [["12", "wrench"]], [["", "wrench"]]]) expect(searchSettings.safeParse({ synonyms: bad }).success).toBe(false)
    expect(searchSettings.parse(undefined)).toEqual({ synonyms: [] })
  })
  it("has a list for tools in which no word stands twice, and pliers and pincers stay apart", () => {
    const { synonyms } = searchSettings.parse(JSON.parse(readFileSync("config/cetech.json", "utf8"))[0].search), all = synonyms.flat()
    expect(new Set(all).size).toBe(all.length); expect(all).toEqual(expect.arrayContaining(["spanner", "wrench"]))
    expect(all.join()).not.toMatch(/pincer|filing/)
  })
})

describe("what may have been meant", () => {
  it("offers words that find something, the likeliest first", () => { expect(meant(tools, "jammer")).toEqual(["hammer"]); expect(meant(tools, "plyars")).toEqual(["pliers"]); expect(meant(tools, "tpae")).toEqual(["tape"]) })
  it("mends each word, and leaves out one that is nowhere near", () => { expect(meant(tools, "claw jammer")).toEqual(["claw hammer"]); expect(meant(tools, "jammer qqqqqq")).toEqual(["hammer"]) })
  it("says nothing about strangers, numbers, a sentence and what was found", () => { for (const q of ["", "claw jammer one two three four", "xylophone", "12345", "hammer", "zz"]) expect(meant(tools, q), q).toEqual([]) })
})
