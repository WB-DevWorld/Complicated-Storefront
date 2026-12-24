import { expect, it } from "vitest"
import { glanceOf } from "@/themes/volt/glance"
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
it("has a value for every setting", () => { expect(settings.parse({})).toEqual({ delivery: "top", glance: 6, beside: true }) })
