import { expect, it } from "vitest"
import { MOST_SHARED, readShared, writeShared } from "@/lib/shared-basket"

const goods = [{ variant_id: "variant_01ABC", quantity: 2 }, { variant_id: "variant_01DEF", quantity: 50 }]

it("writes products and quantities, and reads the same back", () => {
  expect(writeShared(goods)).toBe("01ABC.2-01DEF.50")
  expect(readShared("01ABC.2-01DEF.50")).toEqual(goods)
  // Two lines of one variant are one.
  expect(writeShared([goods[0]!, goods[0]!])).toBe("01ABC.4")
})
it("takes nothing else along from a line of a basket", () => {
  const line = { ...goods[0]!, id: "cali_9", unit_price: 120, metadata: { note: "for Ama" } }
  expect(writeShared([line])).toBe("01ABC.2")
})
it("refuses whatever it would not write itself", () => {
  const many = Array.from({ length: MOST_SHARED + 1 }, (_, n) => `v${n}.1`)
  for (const bad of [undefined, "", "01ABC", "01ABC.0", "01ABC.-1", "01ABC.1.5", "01ABC.02", "01ABC.100001", "01ABC.1e3", "01ABC.1-", "-01ABC.1", "01ABC.1-01ABC.1", "../carts.1", "a b.1", "01ABC.1\n", "<b>.1", "é.1", many.join("-"), `${"a".repeat(65)}.1`, "a".repeat(5000)])
    expect(readShared(bad), String(bad).slice(0, 30)).toBeNull()
  expect(readShared(many.slice(1).join("-"))).toHaveLength(MOST_SHARED)
})
it("makes no link for a basket that doesn't fit in one", () => {
  expect(writeShared([])).toBeNull()
  expect(writeShared(Array.from({ length: MOST_SHARED + 1 }, (_, n) => ({ variant_id: `variant_${n}`, quantity: 1 })))).toBeNull()
  expect(writeShared([{ variant_id: "own-id", quantity: 1 }])).toBeNull()
})
