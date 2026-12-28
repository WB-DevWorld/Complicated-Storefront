import { expect, it } from "vitest"
import { noticesOf } from "@/commerce/notices"
import { facetsOf, matches, type Entry, specificationsOf } from "@/lib/catalogue"

const t = { yes: "Yes", no: "No" }, of = (...list: object[]) => ({ metadata: { cetech_specifications: list } })
const told = (...list: object[]) => noticesOf(of(...list), t).map((n) => `${n.name}: ${n.value}`)

it("warns only about the values that matter", () => {
  expect(told({ code: "battery_included", name: "Battery supplied", value: "Yes" }, { code: "hazards", name: "Dangers", value: "None" }, { code: "condition", name: "Condition", value: "New" }, { code: "small_parts", name: "Small parts", value: false }, { code: "food_safe", name: "Safe for food", value: true }, { code: "known_faults", name: "Faults", value: "None found." })).toEqual([])
  expect(told({ code: "battery_included", name: "Battery supplied", value: "No" }, { code: "food_safe", name: "Safe for food", value: false }, { code: "small_parts", name: "Small parts", value: true })).toEqual(["Small parts: Yes", "Battery supplied: No", "Safe for food: No"])
})
it("puts dangers first, then faults, and joins several values", () => {
  expect(told({ code: "not_in_the_box", name: "What to buy with it", value: "Battery" }, { code: "condition", name: "Condition", value: "Used" }, { code: "known_faults", name: "Faults", value: "Scratch" }, { code: "hazards", name: "Dangers", value: "Flammable" }, { code: "hazards", name: "Dangers", value: "Corrosive" }))
    .toEqual(["Dangers: Flammable, Corrosive", "Faults: Scratch", "Condition: Used", "What to buy with it: Battery"])
})
it("shows a safety detail that nobody has sorted yet, and leaves the ordinary ones to the table", () => {
  expect(told({ code: "laser_class", name: "Laser", value: "3B", group: "Safety and rules" }, { code: "un_number", name: "UN number", value: "1263", group: "Safety and rules" }, { code: "power", name: "Power", value: "5 W", group: "Electrical" })).toEqual(["Laser: 3B"])
  expect(told({ code: "laser_class", name: "Laser", value: "3B", group: "Sécurité", group_code: "safety" })).toEqual(["Laser: 3B"])
})
it("survives broken details", () => expect([told(), noticesOf({ metadata: null }, t), noticesOf({ metadata: { cetech_specifications: "x" } }, t), told({ code: 5, name: "Odd", value: "x", group: 7 })]).toEqual([[], [], [], []]))
it("filters by the PIM's code, so a fact with a new name keeps its address", () => {
  const e = (id: string, name: string) => ({ id, title: id, created: "", categories: [], collection: null, brand: null, price: 1, inStock: true, words: {}, specifications: specificationsOf(of({ code: "finish", name, value: "Matt" })) }) as unknown as Entry
  const list = [e("a", "Finish"), e("b", "Look of the surface")]
  expect(facetsOf(list, {}).specifications).toEqual([{ key: "finish", name: "Finish", values: [{ value: "Matt", count: 2 }] }])
  expect(list.filter((x) => matches(x, { specifications: { finish: ["Matt"] } }))).toHaveLength(2)
})
