import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { cardFacts } from "@/commerce/card"
import { parseStorefronts } from "@/lib/config"
import type { Product } from "@/lib/medusa"
import { place } from "@/lib/page"

const w = place(parseStorefronts(JSON.parse(readFileSync("config/test.json", "utf8")))[0]!, "gh", "en")
const kind = (id: string, amount: number | null, more: object = {}) => ({ id, title: id, sku: `S-${id}`, manage_inventory: true, allow_backorder: false, inventory_quantity: 3, options: [], prices: [], calculated_price: amount === null ? null : { calculated_amount: amount, original_amount: amount, currency_code: "ghs" }, ...more })
const product = (variants: object[], more: object = {}) => ({ id: "p", title: "Paint", handle: "paint 1", metadata: {}, options: [], images: [], thumbnail: null, variants, ...more }) as unknown as Product
const of = (p: Product, more: object = {}) => cardFacts(p, { w, currency: "ghs", rates: null, canPay: true, ...more })
const digits = (s?: string) => s?.replace(/[^\d.]/g, "")

it("prices a card by the lowest version, and says when another costs more", () => {
  const x = of(product([kind("a", 30), kind("b", 20)]), { version: "a" })
  expect(digits(x.price?.now)).toBe("20.00"); expect(x.price).toMatchObject({ from: true, was: undefined, percent: undefined, yours: false, step: undefined })
  expect([x.page, x.href]).toEqual([`${w.path}/products/paint%201`, `${w.path}/products/paint%201?v=a`])
  expect(of(product([kind("a", 20), kind("b", 20)])).price?.from).toBe(false)
})
it("shows a price before a sale only for a sale, and a business its own price without one", () => {
  const sold = { calculated_price: { calculated_amount: 75, original_amount: 100, currency_code: "ghs", calculated_price: { price_list_type: "sale" } } }
  const x = of(product([kind("a", 75, sold)]))
  expect(digits(x.price?.was)).toBe("100.00"); expect(x.price?.percent).toBe(25)
  expect(of(product([kind("a", 75, { ...sold, public_amount: 100 })])).price).toMatchObject({ yours: true, was: undefined, percent: undefined })
})
it("names the lowest price for more pieces, and only when it is lower", () => {
  const steps = (amount: number, to: number | null) => ({ prices: [{ amount: 10, currency_code: "ghs", min_quantity: null, max_quantity: 9 }, { amount, currency_code: "ghs", min_quantity: 10, max_quantity: to }] })
  const x = of(product([kind("a", 10, steps(8, null))])).price?.step
  expect([digits(x?.price), x?.pieces]).toEqual(["8.00", "10+"])
  expect(of(product([kind("a", 10, steps(8, 49))])).price?.step?.pieces).toBe("10 – 49")
  expect(of(product([kind("a", 10, steps(10, null))])).price?.step).toBeUndefined()
})
it("tells no price, nothing left and nobody able to pay apart", () => {
  expect(of(product([kind("a", null)]))).toMatchObject({ price: undefined, gone: false, kinds: [] })
  expect(of(product([kind("a", 5, { inventory_quantity: 0 })]))).toMatchObject({ gone: true, inStock: false, kinds: [] })
  expect(of(product([kind("a", 5)]), { canPay: false })).toMatchObject({ gone: false, kinds: [] })
})
it("offers only the colours somebody can have, and a code only for one version", () => {
  const colour = (id: string, value: string, inventory_quantity = 1) => kind(id, 5, { inventory_quantity, options: [{ option_id: "o", value }] })
  const x = of(product([colour("a", "Red"), colour("b", "Sand Dune"), colour("c", "Blue", 0)], { options: [{ id: "o", title: "Colour" }] }))
  expect(x.colours).toEqual({ all: ["Red", "Sand Dune"], plain: ["Red"] }); expect(x.code).toBeUndefined()
  expect(x.specs()).toEqual([{ name: "Colour", value: "Red, Sand Dune, Blue" }])
  expect(of(product([kind("a", 5)])).code).toBe("S-a")
})
