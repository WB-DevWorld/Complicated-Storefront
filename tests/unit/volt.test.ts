import { expect, it } from "vitest"
import { repeats } from "@/commerce/points"
import { glanceOf, saysNothing, worthSaying } from "@/themes/volt/glance"
import { markOf } from "@/themes/volt/marks"
import settings from "@/themes/volt/settings"

const row = (name: string, value = "1") => ({ name, value })

it("puts the first short specifications on tiles, from every group", () => {
  const specs = [{ group: "Power", specs: [row("Voltage", "20 V"), row("Brand", "TOTAL"), row("Use", "Drilling into wood, plastic and thin metal")] }, { group: "", specs: [row("Torque", "45 Nm"), row("Chuck", "10 mm"), row("Speeds", "2")] }]
  expect(glanceOf(specs, 3).map((s) => s.name)).toEqual(["Voltage", "Torque", "Chuck"])
})
it("shows no tiles when there are too few, or when the shop wants none", () => {
  expect(glanceOf([{ group: "", specs: [row("Voltage"), row("Torque")] }], 6)).toEqual([])
  expect(glanceOf([{ group: "", specs: [row("a"), row("b"), row("c")] }], 0)).toEqual([])
})
it("leaves out the model, which stands under the name, and a size that is the only one", () => {
  const specs = [{ group: "", specs: [row("Model", "C70"), row("Pressure"), row("Inlet"), row("Outlet")] }]
  expect(glanceOf(specs, 6).map((s) => s.name)).toEqual(["Pressure", "Inlet", "Outlet"])
  expect([row("Size", "One"), row("Taille", "Taille unique"), row("Size", "One size")].every(saysNothing)).toBe(true)
  expect([row("Size", "One inch"), row("Speeds", "One")].some(saysNothing)).toBe(false)
})
it("leaves out of a card's table what the card says already, and the only size", () => {
  const specs = [row("Size", "One"), row("Brand", "LONGTIME"), row("Model", "C70"), row("Condition", "Used")]
  expect(worthSaying(specs, ["Longtime", undefined]).map((s) => s.name)).toEqual(["Model", "Condition"])
  expect(worthSaying(specs, ["Regulators", "Used"]).map((s) => s.name)).toEqual(["Brand", "Model"])
})
it("has a value for every setting", () => { expect(settings.parse({})).toEqual({ delivery: "top", glance: 6, beside: true, pick: true }) })

it("draws what the name of a specification is about, and a plain list where it can't tell", () => {
  expect(["Battery pack", "In the box", "Warranty", "Input power", "Weight", "Support", "Matière", "Bluetooth"].map(markOf)).toEqual(["power", "box", "shield", "power", "size", "list", "look", "link"])
})
it("knows when a text's own list says the same as the points", () => {
  expect(repeats(["Runs all night.", "Charges by day"], ["runs all night", "Charges by day", "White"])).toBe(true)
  expect(repeats(["Runs all night"], ["White", "Pin base"])).toBe(false); expect(repeats(["Runs all night"], [])).toBe(false)
})
