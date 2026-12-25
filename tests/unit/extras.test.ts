import { expect, it } from "vitest"
import { extrasOf, kindOf } from "@/commerce/extras"
import { specifications } from "@/components/catalogue/facts"
import { byRider, termsOf } from "@/lib/delivery"
import { authorsOf } from "@/lib/catalogue"
import { type Delivery, type Product, sale, type Variant } from "@/lib/medusa"
import { text } from "@/lib/text"
import { openingOf } from "@/commerce/points"

const product = (metadata: object | null, subtitle?: string) => ({ id: "p", title: "x", handle: "x", description: null, thumbnail: null, variants: [], metadata, subtitle }) as Product

it("finds nothing in a product that says nothing", () => {
  expect(extrasOf(product(null), "gh", "en")).toEqual({ features: [], needs: [], model: undefined, applications: [], questions: [], summary: undefined })
})
it("reads what the PIM sends, in the words of the country and then of the language", () => {
  const m = { cetech_key_features: { "en-GB": ["Other"], "en-GH": ["Own", " ", 3] }, cetech_model: "C70", cetech_related: { needs: ["P1", 2, "P2"] }, cetech_applications: ["Cookers"], cetech_questions: [{ question: "Q", answer: "A" }, { question: "Q" }, null] }
  expect(extrasOf(product(m, "Short"), "gh", "en")).toEqual({ features: ["Own"], needs: ["P1", "P2"], model: "C70", applications: ["Cookers"], questions: [{ question: "Q", answer: "A" }], summary: "Short" })
  expect(extrasOf(product(m), "ng", "en").features).toEqual(["Other"]); expect(extrasOf(product(m), "gh", "fr").features).toEqual([])
})
it("leaves out anything of an unexpected shape", () => {
  expect(extrasOf(product({ cetech_key_features: ["x"], cetech_model: 7, cetech_applications: "x", cetech_questions: {} }), "gh", "en")).toMatchObject({ features: [], model: undefined, applications: [], questions: [] })
})
it("reads Medusa's delivery terms once it sends them, and knows a rider is not free delivery", () => {
  const o = (cetech_delivery: unknown, code = "cb-delivery-same-day") => ({ id: "o", name: "x", type: { code, description: "" }, metadata: { cetech_delivery } }) as Delivery
  expect(termsOf(o({ area: { province: "Greater Accra", inside: true }, order_by: "15:00" }))).toEqual({ province: "Greater Accra", inside: true, before: "15:00" })
  // Free for this basket: it has to be paid earlier. A rider's zero is no free delivery.
  const terms = { area: { province: "Greater Accra", inside: true }, order_by: "15:00", free_before: "13:00" }
  for (const [amount, code, before] of [[80, "cb-delivery-same-day", "15:00"], [0, "cb-delivery-same-day", "13:00"], [0, "cb-delivery-rider", "15:00"]] as const) expect(termsOf({ ...o(terms, code), amount }).before).toBe(before)
  expect(termsOf(o(null))).toEqual({}); expect(termsOf(o({ area: "x", order_by: "late" }))).toEqual({ province: undefined, inside: undefined, before: undefined })
  expect(byRider(o(null, "cb-delivery-rider"))).toBe(true); expect(byRider(o(null))).toBe(false)
})
it("says cart and wishlist where a shop asks for it, and changes no French", () => {
  expect(text("en").basket).toBe("Basket"); expect(text("en", "cart").basket).toBe("Cart"); expect(text("en", "cart").saved).toBe("Wishlist")
  expect(Object.values(text("en", "cart")).filter((x) => /basket/i.test(x))).toEqual([]); expect(text("fr", "cart")).toBe(text("fr"))
})
it("names a unit only where it says something, and in customers' words", () => {
  const v = (metadata: object) => ({ id: "v", metadata }) as unknown as Variant
  expect(kindOf(v({ cetech_unit: "Pair" }), "fr").unit).toBe("paire"); expect(kindOf(v({ cetech_unit: "Meter" }), "en").unit).toBe("metre"); expect(kindOf(v({ cetech_unit: "constructor" }), "en").unit).toBeUndefined()
  for (const m of [{ cetech_unit: "Nos" }, { cetech_unit: "KANBAN-9" }, { cetech_unit: "Pair", cetech_units_in_pack: 6 }, {}]) expect(kindOf(v(m), "en").unit).toBeUndefined()
})
it("says when a sale ends only while there is one and it is not over", () => {
  const v = (type: string | null, ends: unknown) => ({ id: "v", metadata: { cetech_sale_ends: ends }, calculated_price: { calculated_amount: 90, original_amount: 100, calculated_price: { price_list_type: type } } }) as unknown as Variant, now = Date.parse("2026-12-24T12:00:00Z")
  expect(kindOf(v("sale", "2026-12-31T23:59:59+00:00"), "en", now).saleEnds?.toISOString()).toBe("2026-12-31T23:59:59.000Z")
  for (const [type, ends] of [[null, "2026-12-31T23:59:59Z"], ["sale", "2026-12-20T00:00:00Z"], ["sale", "2026-12-31"], ["sale", null]] as const) expect(kindOf(v(type, ends), "en", now).saleEnds).toBeUndefined()
})
it("puts the groups of specifications in the PIM's order", () => {
  const of = (group: string, group_order?: number) => ({ group, group_order, name: `n${group}`, value: "1" })
  expect(specifications(product({ cetech_specifications: [of("C"), of("B", 20), of("A", 10)] }), { yes: "Yes", no: "No" }).map((g) => g.group)).toEqual(["A", "B", "C"])
  expect(specifications(product({ cetech_specifications: [of("C"), of("B")] }), { yes: "Yes", no: "No" }).map((g) => g.group)).toEqual(["C", "B"])
})
it("opens with whole sentences, and never with a heading", () => {
  expect(openingOf("<h2>GEM Cistern – Durable</h2><p>The GEM cistern is a strong one for homes and offices. It flushes well with one push of the button on the top. It lasts.</p>", 115)).toBe("The GEM cistern is a strong one for homes and offices. It flushes well with one push of the button on the top.")
  expect(openingOf("A title of it\n\nThis is what the product really does for you every day.", 100)).toBe("This is what the product really does for you every day.")
  expect(openingOf("word ".repeat(80), 50)).toMatch(/…$/)
})
it("knows an author by the specification's code, whatever its name says", () => {
  const of = (list: object[]) => authorsOf(product({ cetech_specifications: list }))
  expect(of([{ code: "author", name: "Auteur", value: "Ama" }, { code: "author", name: "Auteur", value: "Kofi" }, { code: "author", name: "Auteur", value: "Ama" }])).toEqual({ field: "Auteur", names: ["Ama", "Kofi"] })
  expect(of([{ code: "colour", name: "Author", value: "Red" }])).toBeUndefined()
})
it("says 20% for a price that is 20% lower, and never more than it is", () => {
  const off = (was: number, now: number) => sale({ id: "v", calculated_price: { calculated_amount: now, original_amount: was, calculated_price: { price_list_type: "sale" } } } as unknown as Variant)?.off
  expect([off(60, 48), off(120, 96), off(100, 71), off(100, 70.01), off(3, 2)]).toEqual([20, 20, 29, 29, 33])
})
