import { describe, expect, it } from "vitest"
import { unitPrice } from "@/commerce/unit-price"
import type { Product } from "@/lib/medusa"

const product = (facts: object[], sizes: string[] = ["One"], choice = "Net volume", pack?: number) => ({
  id: "p", title: "Paint", handle: "paint", metadata: { cetech_specifications: facts }, options: [{ id: "o", title: choice }],
  variants: sizes.map((value, i) => ({ id: `v${i}`, title: value, options: [{ option_id: "o", value }], metadata: pack ? { cetech_units_in_pack: pack } : null })),
}) as unknown as Product
const of = (p: Product, price: number, n = 0) => unitPrice(p, p.variants[n], price)
const litres = (value: string | number, unit = "L", code = "net_volume") => ({ code, name: "Net volume", value, unit })

describe("the price of one litre or kilo", () => {
  it("comes from the PIM's own amount, whichever way its unit is written", () => {
    for (const unit of ["L", "l", "Litre"]) expect(of(product([litres("4", unit)], ["Red"], "Colour"), 100)).toEqual({ amount: 25, per: "perLitre" })
    expect(of(product([litres(500, "Gram", "net_weight")], ["Red"], "Colour"), 10)).toEqual({ amount: 20, per: "perKilo" })
  })
  it("follows the size that is chosen", () => {
    const p = product([], ["4 L", "20 L"])
    expect([of(p, 100, 0), of(p, 400, 1)]).toEqual([{ amount: 25, per: "perLitre" }, { amount: 20, per: "perLitre" }])
  })
  it("prices all sizes by the same amount, and only small ones by 100", () => {
    expect(of(product([], ["50 ml", "200 ml"]), 30, 0)).toEqual({ amount: 60, per: "per100ml" })
    expect(of(product([], ["200 ml", "1 L"]), 30, 0)?.per).toBe("perLitre")
    expect(of(product([litres("200", "g", "net_weight")], ["Red"], "Colour"), 30)).toEqual({ amount: 15, per: "per100g" })
  })
  it("counts every piece of a pack", () => expect(of(product([litres("0.5")], ["Pack of 6"], "Pack size", 6), 30)).toEqual({ amount: 10, per: "perLitre" }))
  it("says nothing where it would repeat the price or be a guess", () => {
    expect(of(product([litres("1")], ["Red"], "Colour"), 100)).toBeUndefined()
    expect(of(product([], ["20 L"], "Size"), 100)).toBeUndefined()
    expect(of(product([{ code: "capacity_litres", name: "Holds", value: "138", unit: "L" }]), 100)).toBeUndefined()
    for (const value of ["2 x 5 L", "4 L or 1 kg", "about 4 L", "4", "0 L", "1 Gallon Liquid (US)"]) expect(of(product([], [value]), 100), value).toBeUndefined()
    // A chosen amount nobody can read is not replaced by another one.
    expect(of(product([litres("4")], ["Large"]), 100)).toBeUndefined()
    expect(unitPrice(product([litres("4")]), undefined, 100)).toBeUndefined()
  })
})
