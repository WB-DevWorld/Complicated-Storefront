import { expect, it } from "vitest"
import { choices } from "@/components/catalogue/choices"
import type { Variant } from "@/lib/medusa"
import { guideFor, readSizeGuide, withoutGuide } from "@/commerce/size-guide"

const text = "Measured on: body\nS: chest 88, waist 70, length 100\nM: Chest 94-98, waist 76.5 cm"
it("reads the measures as the PIM asks for them", () => {
  expect(readSizeGuide(text)).toEqual({ on: "body", measures: ["Chest", "Waist", "Length"], sizes: [{ size: "S", values: ["88", "70", "100"] }, { size: "M", values: ["94 – 98", "76.5", ""] }] })
  expect(readSizeGuide("EU 42: inside length 26,5")).toEqual({ on: undefined, measures: ["Inside length"], sizes: [{ size: "EU 42", values: ["26,5"] }] })
})
it("reads nothing at all when one line is unclear", () => {
  for (const odd of ["", "See the picture", "S: chest 88\nM is larger", "S: chest", "S: chest 88 inches", "S: 88, 70", "S: chest 88, chest 90", "S: chest 88\nS: chest 90", "Measured on: a doll\nS: chest 88"]) expect(readSizeGuide(odd), odd).toBeNull()
})
it("belongs to the choice that has its sizes, or stays among the details", () => {
  const p = { metadata: { cetech_specifications: [{ code: "size_chart", name: "Size chart in centimetres", value: text }, { code: "material", name: "Material", value: "Cotton" }] } }, group = (...v: string[]) => ({ values: v.map((value) => ({ value })) })
  expect(guideFor(p, [group("Red", "Blue"), group("s", "M", "L")])?.group).toBe(1)
  expect(guideFor(p, [group("Red")])).toBeUndefined(); expect(guideFor(p, [])).toBeUndefined()
  expect(withoutGuide(p).metadata.cetech_specifications.map((s) => s.name)).toEqual(["Material"])
})
it("puts sizes from small to large, unless somebody set an order in Medusa", () => {
  const order = (rank: number, ...sizes: string[]) => choices({ options: [{ id: "o", title: "Size" }], variants: sizes.map((value, i) => ({ id: value, title: value, variant_rank: i * rank, options: [{ option_id: "o", value }], manage_inventory: false, allow_backorder: true }) as Variant) }, undefined)[0]!.values.map((v) => v.value)
  expect(order(0, "L", "M", "S", "XL")).toEqual(["S", "M", "L", "XL"]); expect(order(0, "42", "9.5")).toEqual(["9.5", "42"])
  expect(order(1, "L", "M", "S")).toEqual(["L", "M", "S"]); expect(order(0, "Red", "Blue")).toEqual(["Red", "Blue"])
})
