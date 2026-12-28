import { expect, it } from "vitest"
import { type Choices, choicesIn, stillToChoose } from "@/lib/basket"
import type { Storefront } from "@/lib/config"
import { offeredFor } from "@/lib/delivery"
import type { Cart, Delivery, Line, Product } from "@/lib/medusa"
import { stateOf } from "@/lib/order-parts"
import { review } from "@/lib/seller"

const one = { id: "s", name: "Shop", medusa: {}, delivery: { ways: ["order"] } } as unknown as Storefront, many = { ...one, marketplace: true } as Storefront
const product = (id: string, metadata: object) => ({ id, metadata, variants: [{ id: `v${id}` }] }) as unknown as Product
const products = [product("a", { core: { place: "plc_a", seller: "Ama" } }), product("b", { company_name: "Seller Ltd" }), product("c", {}), product("d", { core: { place: "plc_d" } })]
const basket = (ids: string[], ways: string[] = []) => ({ currency_code: "ghs", items: ids.map((id) => ({ id: `l${id}`, product_id: id, variant_id: `v${id}`, unit_price: 5 })), shipping_methods: ways.map((id) => ({ shipping_option_id: id })) }) as unknown as Cart
const way = (id: string, place?: string, code = "x-delivery-standard") => ({ id, name: id, amount: 5, type: { code, description: "" }, metadata: place ? { core: { place } } : null }) as unknown as Delivery

it("divides a basket by seller only where several sell", () => {
  const { groups, sellers } = review(many, "gh", basket(["a", "b", "c", "d"]), products)
  expect(groups.map((g) => [g.place, g.seller, g.lines])).toEqual([["plc_a", "Ama", ["la"]], [null, "Seller Ltd", ["lb", "lc"]], ["plc_d", null, ["ld"]]])
  // Medusa gives the lines in any order. A seller keeps its place on the page all the same.
  expect(review(many, "gh", basket(["d", "c", "b", "a"]), products).groups.map((g) => g.place)).toEqual(["plc_a", null, "plc_d"])
  // A place whose name never came is not called something else.
  expect(sellers).toEqual(["Ama", "Seller Ltd", "Shop"])
  const alone = review(one, "gh", basket(["a", "b", "c", "d"]), products)
  expect(alone.groups).toHaveLength(1); expect(alone.sellers).toEqual(["Seller Ltd"])
})

it("offers a seller's own delivery only, and in a shop with one seller what it always did", () => {
  const list = [way("shop"), way("ama", "plc_a"), way("kofi", "plc_k"), way("pick", "plc_a", "x-pickup")], where = { country: "gh" } as never
  const ids = (s: Storefront, place?: string | null, collect = false) => offeredFor(s, { place, companies: [], region: undefined, collect } as never, list, where).map((o) => o.id)
  expect(ids(many, "plc_a")).toEqual(["ama", "pick"]); expect(ids(many, "plc_a", true)).toEqual(["pick"]); expect(ids(many, null)).toEqual(["shop"]); expect(ids(many, "plc_new")).toEqual([])
  expect(ids(one)).toEqual(["shop", "ama", "kofi", "pick"])
})

it("knows which seller still has no delivery", () => {
  const groups = review(many, "gh", basket(["a", "b"]), products).groups, all = [way("shop"), way("ama", "plc_a")]
  const choices = (c: Cart): Choices[] => choicesIn(many, c, groups, (g) => all.filter((o) => (o.metadata as any)?.core?.place === (g.place ?? undefined)))
  const still = (ways: string[]) => { const c = basket(["a", "b"], ways); return stillToChoose(many, c, choices(c)) }
  expect(still([])).toBeTruthy(); expect(still(["ama"])).toBeTruthy(); expect(still(["ama", "shop"])).toBeNull()
  // One that belongs to nobody in the basket would be charged too.
  expect(still(["ama", "shop", "kofi"])).toBeTruthy()
})

it("says of a seller's goods only what Medusa knows of all of them", () => {
  const line = (quantity: number, fulfilled_quantity?: number, delivered_quantity?: number) => ({ quantity, detail: { fulfilled_quantity, delivered_quantity } }) as unknown as Line
  const open = { fulfillment_status: "partially_fulfilled" }
  expect(stateOf(open, [line(2, 2, 2), line(1, 1, 1)])).toBe("delivered"); expect(stateOf(open, [line(2, 2, 2), line(1, 1)])).toBe("packed"); expect(stateOf(open, [line(2, 1)])).toBeUndefined(); expect(stateOf(open, [line(1)])).toBeUndefined()
  expect(stateOf({ fulfillment_status: "canceled" }, [line(1)])).toBe("cancelled")
})
