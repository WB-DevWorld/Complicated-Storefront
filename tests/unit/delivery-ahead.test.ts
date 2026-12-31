import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Storefront } from "@/lib/config"
import { wordsFor } from "@/lib/delivery"
import { type Cart, Refused } from "@/lib/medusa"
import { text } from "@/lib/text"

const { deliveries, makeCart, productFacts } = vi.hoisted(() => ({ deliveries: vi.fn(), makeCart: vi.fn(), productFacts: vi.fn() }))
vi.mock("@/lib/medusa", async (original) => ({ ...await original<typeof import("@/lib/medusa")>(), deliveries, makeCart, productFacts }))
const shop = { id: "s", medusa: {}, delivery: { ways: ["order", "rider"], riderRegions: ["Volta"] } } as Storefront, choice = { id: "so", name: "Next day", amount: 50, type: { code: "x-delivery-next-day", description: "" } }
let ahead: typeof import("@/lib/delivery-ahead")["deliveryAhead"]
let now: typeof import("@/lib/delivery-ahead")["deliveryInBasket"]
let made = 0

beforeEach(async () => {
  vi.resetModules(); vi.useFakeTimers(); vi.spyOn(console, "error").mockImplementation(() => {})
  made = 0; makeCart.mockReset().mockImplementation(async () => ({ id: `c${++made}` })); deliveries.mockReset().mockResolvedValue([choice])
  ;({ deliveryAhead: ahead, deliveryInBasket: now } = await import("@/lib/delivery-ahead"))
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

it("asks with one basket for each country, and keeps the answer", async () => {
  expect(await ahead(shop, "r", "gh")).toEqual([choice]); await ahead(shop, "r", "gh"); await ahead(shop, "r", "tg")
  expect(made).toBe(2); expect(deliveries).toHaveBeenCalledTimes(2)
  // Medusa tells of the rider only for a region that has one.
  expect(makeCart.mock.calls.map((x) => x[3].province)).toEqual(["Volta", undefined])
  // Much later the answer is asked for again, with the same basket.
  vi.advanceTimersByTime(2 * 60 * 60_000); await ahead(shop, "r", "gh")
  expect(made).toBe(2); expect(deliveries).toHaveBeenLastCalledWith(shop, "c1")
})
it("makes another basket when Medusa has cleared the first away", async () => {
  await ahead(shop, "r", "gh"); vi.advanceTimersByTime(2 * 60 * 60_000)
  deliveries.mockRejectedValueOnce(new Refused(404, "not_found", "gone"))
  expect(await ahead(shop, "r", "gh")).toEqual([choice]); expect(made).toBe(2)
})
it("says nothing after a fault, and leaves Medusa alone for a minute", async () => {
  deliveries.mockRejectedValue(new Refused(400, "invalid", "no"))
  expect(await ahead(shop, "r", "gh")).toEqual([]); await ahead(shop, "r", "gh"); expect(made).toBe(1)
  deliveries.mockResolvedValue([choice]); vi.advanceTimersByTime(61_000)
  expect(await ahead(shop, "r", "gh")).toEqual([choice])
})
it("doesn't hold the page up for a slow answer", async () => {
  let answer = (_: unknown) => {}
  deliveries.mockReturnValue(new Promise((done) => { answer = done }))
  const first = ahead(shop, "r", "gh"); await vi.advanceTimersByTimeAsync(1001); expect(await first).toEqual([])
  answer([choice]); await vi.advanceTimersByTimeAsync(1); expect(await ahead(shop, "r", "gh")).toEqual([choice])
})
const way = (id: string, end: string, amount: number) => ({ id, name: id, amount, type: { code: end, description: "" } })
const rider = way("rider", "a-delivery-rider", 0), aNext = way("a", "a-delivery-next-day", 50), bNext = way("b", "b-delivery-next-day", 70), pickup = way("p", "a-pickup", 0)
const mine = (sellers: string[], province?: string) => ({ id: "mine", region_id: "r", currency_code: "ghs", shipping_address: province ? { province } : null, shipping_methods: [],
  items: sellers.map((x) => ({ product_id: x, variant_id: x, unit_price: 5, metadata: { cetech_seller: { company: x } } })) }) as unknown as Cart
const sells = () => productFacts.mockImplementation(async (_, ids: string[]) => ids.map((id) => ({ id, metadata: {}, variants: [{ id }] })))
const names = async (s: Storefront, c: Cart) => (await now(s, "gh", c)).flatMap((x) => x.options).map((o) => o.id)

it("shows in the basket what the checkout will offer: of the one seller, or of the one who brings goods of both", async () => {
  sells(); deliveries.mockResolvedValue([rider, aNext, bNext, pickup]); const both = { ...shop, delivery: { ...shop.delivery, mixedBy: "b" } } as Storefront
  expect(await names(shop, mine(["a"], "Volta"))).toEqual(["rider", "a", "p"]); expect(await names(shop, mine(["b"], "Volta"))).toEqual(["b"]); expect(await names(both, mine(["a", "b"], "Volta"))).toEqual(["b"])
  // Not where the rider isn't paid, and not when that way is switched off.
  expect(await names(shop, mine(["a"], "Ashanti"))).toEqual(["a", "p"]); expect(await names({ ...shop, delivery: { ways: ["order"] } } as Storefront, mine(["a"], "Volta"))).toEqual(["a", "p"])
  expect(await names({ ...shop, delivery: { ways: ["rider"] } } as Storefront, mine(["a"], "Volta"))).toEqual(["rider", "p"]); expect(made).toBe(0)
})
it("tells of the rider before there is an address, with the prices of this basket for the rest", async () => {
  sells(); deliveries.mockImplementation(async (_, id: string) => (id === "mine" ? [{ ...aNext, amount: 0 }] : [rider, aNext]))
  expect((await now(shop, "gh", mine(["a"]))).flatMap((x) => x.options).map((o) => [o.id, o.amount])).toEqual([["a", 0], ["rider", 0]])
})
it("asks again for each view of a basket, and never loses the page over it", async () => {
  sells(); const c = mine(["x"], "Volta"); expect((await now(shop, "gh", c)).map((x) => x.options)).toEqual([[choice]]); await now(shop, "gh", c); expect(deliveries).toHaveBeenCalledTimes(2); expect(made).toBe(0)
  deliveries.mockRejectedValueOnce(new Refused(404, "not_found", "gone")); expect(await now(shop, "gh", c)).toEqual([]); expect(console.error).not.toHaveBeenCalled()
  deliveries.mockRejectedValueOnce(new Error("away")); expect(await now(shop, "gh", c)).toEqual([]); expect(console.error).toHaveBeenCalledOnce()
  // What the checkout would send back has no choices.
  productFacts.mockResolvedValueOnce([]); expect(await now(shop, "gh", c)).toEqual([])
  deliveries.mockReturnValue(new Promise(() => {})); const slow = now(shop, "gh", c); await vi.advanceTimersByTimeAsync(1001); expect(await slow).toEqual([])
})
it("says it in French on a French page, and in Medusa's words for a choice we don't know", () => {
  expect(wordsFor(choice, text("fr"), "fr").name).toBe("Livraison le lendemain dans le Grand Accra")
  expect(wordsFor({ ...choice, type: { code: "x-new", description: "By boat" } }, text("fr"), "fr").description).toBe("By boat")
})
