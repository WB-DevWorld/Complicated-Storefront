import { expect, it } from "vitest"
import { numbersOf, shownCode, skuOf } from "@/lib/catalogue"
import type { Variant } from "@/lib/medusa"
import { find, wordsOf } from "@/lib/find"
import { nameIn, nameParts } from "@/lib/person"
import { soldLine } from "@/lib/seller"
import { text } from "@/lib/text"

it("shows a buyer the shop's own number, and never the PIM's count", () => {
  const v = (sku: string | null, erpnext_item?: string) => ({ sku, metadata: { erpnext_item } }) as unknown as Variant
  for (const [sku, item, shown] of [["PIM-000016", "4711-WEB", "4711"], ["PIM-000016", undefined, undefined], ["PIM-000016", "PIM-000016", undefined], ["GRV-9", "PIM-000016", "GRV-9"], ["GRV-9", undefined, "GRV-9"], [null, undefined, undefined], ["PIM-000016-50", undefined, undefined], ["PIMENT-1", undefined, "PIMENT-1"]] as const) expect(shownCode(v(sku, item)), `${sku} ${item}`).toBe(shown)
  // Staff and links still have it, so typing it finds the product.
  expect(numbersOf(v("PIM-000016", "4711-WEB"))).toEqual(["PIM-000016", "4711-WEB", "4711"]); expect(numbersOf(v("PIM-000016"))).toEqual(["PIM-000016"])
})
it("shows the seller's own number of an outside business's goods, and never our id", () => {
  const id = "ver_f948964c-ba50-4998-944b-7a4aae037d79", v = (code?: string | null, sku = id) => ({ sku, metadata: { core: { counted: "1", code } } }) as unknown as Variant
  for (const none of [undefined, null, " "]) { expect(shownCode(v(none))).toBeUndefined(); expect(skuOf(v(none))).toBeUndefined() }
  expect(shownCode(v("POT-1"))).toBe("POT-1"); expect(skuOf(v("POT-1"))).toBe("POT-1"); expect(numbersOf(v("POT-1"))).toContain("POT-1")
  // Everybody else's stays as it was, the PIM's count too.
  expect(skuOf(v(null, "PIM-000016"))).toBe("PIM-000016"); expect(shownCode(v(undefined, "GRV-9"))).toBe("GRV-9")
})
it("finds a product by the number under its bars, with 12, 13 or 14 digits", () => {
  const v = (more: object) => ({ sku: "A-1", metadata: null, ...more })
  expect(numbersOf(v({ barcode: "6034000123455" }))).toEqual(["A-1", "6034000123455"])
  for (const written of ["036000291452", "0036000291452", "00036000291452"]) for (const typed of ["036000291452", "0036000291452"]) expect(numbersOf(v({ upc: written })), written).toContain(typed)
  expect(numbersOf(v({ barcode: " ", ean: null }))).toEqual(["A-1"])
  const box = { words: wordsOf({ name: ["Comb"], more: [], codes: numbersOf(v({ barcode: "6034000123455" })) }) }
  expect(find([box], "6034 0001 23455").list).toEqual([box]); expect(find([box], "6034000123456").list).toEqual([])
})
it("says who sells through whose shop, and nothing twice", () => {
  const say = (sellers: string[], lang: "en" | "fr" = "en") => soldLine({ shop: { name: "North" }, t: text(lang) }, sellers)
  expect(say(["Seller Ltd"])).toBe("Sold by Seller Ltd through North"); expect(say(["Seller Ltd", "Other Ltd"])).toBe("Sold by Seller Ltd, Other Ltd through North")
  expect(say(["NORTH"])).toBe("Sold by NORTH"); expect(say(["Seller Ltd"], "fr")).toBe("Vendu par Seller Ltd via North")
})
it("keeps a name as it was typed, in one box or in two", () => {
  const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f }
  expect(nameIn(form({ name: "  Ama  Serwaa Test " }))).toBe("Ama Serwaa Test"); expect(nameIn(form({ first_name: "Ama", last_name: "Test" }))).toBe("Ama Test"); expect(nameIn(form({ name: " " }))).toBe("")
  expect(nameParts("Ama Serwaa Test")).toEqual({ first_name: "Ama Serwaa", last_name: "Test" }); expect(nameParts("Ama")).toEqual({ first_name: "Ama", last_name: "" })
})
