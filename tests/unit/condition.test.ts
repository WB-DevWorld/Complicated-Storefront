import { describe, expect, it } from "vitest"
import { saidNew, stateOf } from "@/lib/condition"

const product = (value?: string) => ({ metadata: { cetech_specifications: value === undefined ? [{ code: "colour", name: "Colour", value: "New" }] : [{ code: "condition", name: "Condition", value }] } })
describe("what state goods are in", () => {
  it("names goods that aren't new, as search engines do", () => {
    expect(["Used", "Refurbished", "Reconditionné", "Open box"].map((x) => stateOf(product(x))?.schema)).toEqual(["UsedCondition", "RefurbishedCondition", "RefurbishedCondition", "UsedCondition"])
    expect(stateOf(product("Open box"))?.said).toBe("Open box")
  })
  it("never takes an unknown word for new", () => expect([stateOf(product("D’occasion"))?.schema, saidNew(product("D’occasion"))]).toEqual(["UsedCondition", false]))
  it("tells new goods from goods nobody spoke about", () => {
    expect([stateOf(product("New")), saidNew(product("New")), saidNew(product("Neuf"))]).toEqual([undefined, true, true])
    expect([stateOf(product()), saidNew(product())]).toEqual([undefined, false])
  })
})
