import { expect, it } from "vitest"
import { numbersOf, shownCode } from "@/lib/catalogue"
import type { Variant } from "@/lib/medusa"
import { nameIn, nameParts } from "@/lib/person"
import { soldLine } from "@/lib/seller"
import { text } from "@/lib/text"

it("shows a buyer the shop's own number, and never the PIM's count", () => {
  const v = (sku: string | null, erpnext_item?: string) => ({ sku, metadata: { erpnext_item } }) as unknown as Variant
  for (const [sku, item, shown] of [["PIM-000016", "4711-WEB", "4711"], ["PIM-000016", undefined, undefined], ["PIM-000016", "PIM-000016", undefined], ["GRV-9", "PIM-000016", "GRV-9"], ["GRV-9", undefined, "GRV-9"], [null, undefined, undefined], ["PIM-000016-50", undefined, undefined], ["PIMENT-1", undefined, "PIMENT-1"]] as const) expect(shownCode(v(sku, item)), `${sku} ${item}`).toBe(shown)
  // Staff and links still have it, so typing it finds the product.
  expect(numbersOf(v("PIM-000016", "4711-WEB"))).toEqual(["PIM-000016", "4711-WEB", "4711"]); expect(numbersOf(v("PIM-000016"))).toEqual(["PIM-000016"])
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
