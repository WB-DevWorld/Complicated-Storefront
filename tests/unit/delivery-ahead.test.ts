import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Storefront } from "@/lib/config"
import { wordsFor } from "@/lib/delivery"
import { Refused } from "@/lib/medusa"
import { text } from "@/lib/text"

const { deliveries, makeCart } = vi.hoisted(() => ({ deliveries: vi.fn(), makeCart: vi.fn() }))
vi.mock("@/lib/medusa", async (original) => ({ ...await original<typeof import("@/lib/medusa")>(), deliveries, makeCart }))
const shop = { id: "s" } as Storefront, choice = { id: "so", name: "Next day", amount: 50, type: { code: "x-delivery-next-day", description: "" } }
let ahead: typeof import("@/lib/delivery-ahead")["deliveryAhead"]
let now: typeof import("@/lib/delivery-ahead")["deliveryNow"]
let made = 0

beforeEach(async () => {
  vi.resetModules(); vi.useFakeTimers(); vi.spyOn(console, "error").mockImplementation(() => {})
  made = 0; makeCart.mockReset().mockImplementation(async () => ({ id: `c${++made}` })); deliveries.mockReset().mockResolvedValue([choice])
  ;({ deliveryAhead: ahead, deliveryNow: now } = await import("@/lib/delivery-ahead"))
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

it("asks with one basket for each country, and keeps the answer", async () => {
  expect(await ahead(shop, "r", "gh")).toEqual([choice]); await ahead(shop, "r", "gh"); await ahead(shop, "r", "tg")
  expect(made).toBe(2); expect(deliveries).toHaveBeenCalledTimes(2)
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
it("asks again for each view of a basket, and never loses the page over it", async () => {
  expect(await now(shop, "mine")).toEqual([choice]); await now(shop, "mine"); expect(deliveries).toHaveBeenCalledTimes(2); expect(made).toBe(0)
  deliveries.mockRejectedValueOnce(new Refused(404, "not_found", "gone")); expect(await now(shop, "mine")).toEqual([]); expect(console.error).not.toHaveBeenCalled()
  deliveries.mockRejectedValueOnce(new Error("away")); expect(await now(shop, "mine")).toEqual([]); expect(console.error).toHaveBeenCalledOnce()
  deliveries.mockReturnValue(new Promise(() => {})); const slow = now(shop, "mine"); await vi.advanceTimersByTimeAsync(1001); expect(await slow).toEqual([])
})
it("says it in French on a French page, and in Medusa's words for a choice we don't know", () => {
  expect(wordsFor(choice, text("fr"), "fr").name).toBe("Livraison le lendemain dans le Grand Accra")
  expect(wordsFor({ ...choice, type: { code: "x-new", description: "By boat" } }, text("fr"), "fr").description).toBe("By boat")
})
