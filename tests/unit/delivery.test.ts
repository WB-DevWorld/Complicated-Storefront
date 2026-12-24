import { expect, it } from "vitest"
import { storefrontSchema } from "@/lib/config"
import { byRider, offeredFor, riderPaid, wordsFor } from "@/lib/delivery"
import type { Delivery } from "@/lib/medusa"
import { regionIn, regionsOf } from "@/lib/regions"
import { text } from "@/lib/text"

const choice = (code: string, amount = 50): Delivery => ({ id: code, name: code, amount, type: { code, description: "" } })
const shop = (delivery: object = {}) => ({ delivery: storefrontSchema.shape.delivery.parse(delivery) })
const all = [choice("one-pickup", 0), choice("two-pickup", 0), choice("one-delivery-rider", 0), choice("onetwo-pickup", 0), choice("one-delivery-next-day"), choice("one-delivery")]
const codes = (list: Delivery[]) => list.map((o) => o.id)

it("lets one seller bring a basket with goods of two", () => {
  const two = ["one", "two"], everything = ["one-pickup", "two-pickup", "one-delivery-rider", "onetwo-pickup", "one-delivery-next-day"]
  expect(codes(offeredFor(shop({ mixedBy: "one" }), { companies: two }, all))).toEqual(["one-pickup", "one-delivery-rider", "one-delivery-next-day"])
  expect(codes(offeredFor(shop({ mixedBy: "one" }), { companies: ["two"] }, all))).toEqual(["two-pickup"])
  // Nobody known, or a seller without choices of its own.
  for (const companies of [[], ["three"]]) expect(codes(offeredFor(shop(), { companies }, all))).toEqual(everything)
  expect(codes(offeredFor(shop(), { companies: two }, all))).toEqual(everything)
})
it("offers only the ways to pay for delivery that the shop has on, and picking up always", () => {
  const ask = (more: object, region?: string) => codes(offeredFor(shop(more), { companies: [], region }, all)).filter((x) => x.startsWith("one-"))
  expect(ask({ ways: ["order"] })).toEqual(["one-pickup", "one-delivery-next-day"])
  expect(ask({ ways: ["rider"] })).toEqual(["one-pickup", "one-delivery-rider"])
  expect(ask({ riderRegions: ["Volta"] }, "Volta")).toContain("one-delivery-rider"); expect(ask({ riderRegions: ["Volta"] }, "Oti")).not.toContain("one-delivery-rider")
  expect(ask({ riderRegions: ["Volta"] })).not.toContain("one-delivery-rider")
  expect(() => shop({ ways: [] })).toThrow("at least one way")
})
it("tells a delivery that the rider is paid for from one that is free", () => {
  expect(all.filter(byRider).map((o) => o.id)).toEqual(["one-delivery-rider"])
  const on = (name: string, amount: number) => riderPaid({ shipping_methods: [{ name, amount }] })
  expect(on("Delivery in Greater Accra from One Ltd, paid to the rider", 0)).toBe(true)
  expect(on("Pick up at the store", 0)).toBe(false); expect(on("Next day", 0)).toBe(false); expect(riderPaid({})).toBe(false)
})
it("spells a region as Medusa does, and guesses nothing", () => {
  expect(regionsOf("gh")).toHaveLength(16)
  expect(regionIn("gh", " greater-accra region ")).toBe("Greater Accra")
  for (const x of ["Accra", "", null]) expect(regionIn("gh", x)).toBeNull()
  expect(regionIn("tg", " Maritime ")).toBe("Maritime"); expect(regionIn("tg", " ")).toBeNull()
})
it("has French words for it that name no price", () => {
  const one = choice("one-delivery-rider", 0), { name, description } = wordsFor(one, text("fr"), "fr")
  expect(wordsFor({ ...one, name: "Delivery in Greater Accra from One Ltd, paid to the rider" }, text("fr"), "fr").name).toBe("Livraison payée au livreur (Greater Accra)")
  expect(name).toBe("Livraison payée au livreur"); expect(description).toContain("vous le payez à son arrivée"); expect(text("fr").toRider).toBe("Payée au livreur")
})
it("tells somebody who picks up to wait until the order is ready, in every language", () => {
  const one = { ...choice("one-pickup", 0), name: "Pick up at the One Ltd store", type: { code: "one-pickup", description: "Collect it yourself, free" } }
  expect(wordsFor(one, text("en"), "en")).toEqual({ name: "Pick up at the One Ltd store", description: "Free. Come once we have confirmed that your order is ready." })
  expect(wordsFor(one, text("fr"), "fr").description).toContain("est prête")
})
it("doesn't offer a delivery inside one region to an address in another", () => {
  const near = (code: string, name: string, more = {}) => ({ ...choice(code), name, ...more })
  const list = [
    near("one-pickup", "Pick up at the One Ltd store"), near("one-delivery-station", "Outside Greater Accra, by bus from One Ltd"),
    near("one-delivery-next-day", "Next-day delivery in Greater Accra from One Ltd"), near("one-delivery-same-day", "Same-day delivery in Greater Accra"),
  ]
  const ask = (region?: string, l = list) => codes(offeredFor(shop(), { companies: ["one"], region }, l))
  expect(ask("Volta")).toEqual(["one-pickup", "one-delivery-station"])
  expect(ask("Greater Accra")).toHaveLength(4); expect(ask()).toHaveLength(4)
  expect(offeredFor(shop(), { companies: ["one"], region: "Volta" }, list, "any")).toHaveLength(4)
  // Medusa's own fact goes before the name, and a name without a region hides nothing.
  const fact = (inside: boolean) => [near("one-delivery-next-day", "Next-day delivery in Volta from One Ltd", { metadata: { cetech_delivery: { area: { province: "Oti", inside } } } })]
  expect(ask("Volta", fact(true))).toEqual([]); expect(ask("Oti", fact(true))).toHaveLength(1); expect(ask("Volta", fact(false))).toHaveLength(1)
  expect(ask("Volta", [near("one-delivery-next-day", "Next-day delivery")])).toHaveLength(1)
})
