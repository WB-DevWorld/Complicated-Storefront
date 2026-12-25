import { expect, it } from "vitest"
import { storefrontSchema } from "@/lib/config"
import { byRider, dearDelivery, offeredFor, riderPaid, shortFor, wordsFor } from "@/lib/delivery"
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

/** Medusa's own names and conditions, word for word. */
const NEXT = "Inside Greater Accra, delivered the next working day for orders paid by 5:00 pm. Orders paid after 5:00 pm go one working day later; on a Saturday they still arrive on Monday. We deliver Monday to Saturday. Free on orders of GHS 10,000 or more."
const SAME = "Inside Greater Accra, delivered today for orders paid before 3:00 pm from Monday to Saturday; later orders go the next working day, and so do orders paid on a Sunday. We deliver Monday to Saturday. Free on orders of GHS 10,000 or more paid before 1:00 pm; a free order paid later goes the next working day."
const said = (code: string, name: string, description = "", amount = 50): Delivery => ({ id: code, name, amount, type: { code: `one-${code}`, description } })
const short = (o: Delivery, lang: "en" | "fr" = "en", sellers = ["One Ltd"]) => shortFor(o, text(lang), lang, sellers)
const next = said("delivery-next-day", "Next-day delivery in Greater Accra from One Ltd", NEXT), same = said("delivery-same-day", "Same-day delivery in Greater Accra from One Ltd", SAME, 80)

it("says each choice in a few words, with the hour that counts beside it and the rest behind it", () => {
  expect(short(next)).toEqual({ name: "Next working day in Greater Accra", note: "Pay before 5:00 PM, or it goes one working day later.", more: NEXT })
  expect(short(same)).toEqual({ name: "Same day in Greater Accra", note: "Pay before 3:00 PM, or it goes the next working day.", more: SAME })
  // Medusa's words from before 26 December, which production may still send.
  const older = "Inside Greater Accra, delivered the next working day for orders placed by 5:00 pm. Orders after 5:00 pm go a day later.", olderSame = "Inside Greater Accra, delivered today for orders paid before 3:00 pm; later orders go the next working day."
  expect(short({ ...next, type: { ...next.type!, description: older } }).note).toBe("Order before 5:00 PM, or it goes one working day later."); expect(short({ ...same, type: { ...same.type!, description: olderSame } }).note).toBe("Pay before 3:00 PM, or it goes the next working day.")
  // Free for this basket: it has to be paid earlier.
  expect(short({ ...same, amount: 0 }).note).toBe("Pay before 1:00 PM, or it goes the next working day."); expect(short({ ...next, amount: 0 }).note).toContain("before 5:00 PM")
  expect(short(said("pickup", "Pick up at the One Ltd store", "Collect it yourself, free", 0))).toEqual({ name: "Pick up at the store", note: "Come once we have confirmed that your order is ready." })
  expect(short(said("delivery-station", "Outside Greater Accra, by bus from One Ltd", "The station calls you with its fare to you, which you pay them.", 30))).toMatchObject({ name: "Outside Greater Accra, by bus", note: "The station adds its own fare, which you pay there." })
  expect(short(said("delivery-rider", "Delivery in Greater Accra from One Ltd, paid to the rider", "We tell you the rider's price before your order leaves.", 0))).toMatchObject({ name: "By rider in Greater Accra", note: "We tell you the price before your order leaves." })
  expect(short(next, "fr")).toMatchObject({ name: "Jour ouvrable suivant, Greater Accra", note: "Payez avant 17:00, sinon départ un jour ouvrable plus tard." })
  expect(short(same, "fr").name).toBe("Le jour même, Greater Accra")
})
it("keeps the whole name and shows every condition when it can't be sure", () => {
  // Another seller, several, or none known: the name still says who sends.
  for (const sellers of [["Two Ltd"], ["One Ltd", "Two Ltd"], []]) expect(short(next, "en", sellers).name).toBe(next.name)
  expect(short(said("delivery-next-day", "Next-day delivery in Greater Accra", "Order by 5 pm")).name).toBe("Next-day delivery in Greater Accra")
  expect(short(said("delivery-same-day", "Fast same-day delivery in Greater Accra", SAME)).name).toBe("Fast same-day delivery in Greater Accra")
  expect(short(said("van", "By van from One Ltd to you", "Vans leave at 9:30"))).toEqual({ name: "By van from One Ltd to you", note: "Vans leave at 9:30" })
  const two = "For orders placed by 5:00 pm. On Saturdays for orders placed by 1:00 pm."
  expect(short(said("delivery-next-day", "Next day", two))).toEqual({ name: "Next day", note: two })
  // Whether the hour is for paying or for ordering is a fact of Medusa's too, while its sentence still says the other.
  const placed = "Inside Greater Accra, delivered the next working day for orders placed by 5:00 pm. Orders after 5:00 pm go a day later.", facts = (counted_from: string | null) => ({ ...next, type: { ...next.type!, description: placed }, metadata: { cetech_delivery: { order_by: "17:00", counted_from } } })
  expect(short(facts("payment")).note).toBe("Pay before 5:00 PM, or it goes one working day later."); expect(short(facts("payment"), "fr").note).toContain("Payez avant 17:00"); expect(short(facts(null)).note).toContain("Order before")
  // Medusa's figure goes before its words, and "tomorrow" is never said for a working day.
  expect(short({ ...next, metadata: { cetech_delivery: { order_by: "16:00" } } }).note).toContain("before 4:00 PM")
  for (const o of [next, same]) for (const lang of ["en", "fr"] as const) expect(JSON.stringify(short(o, lang))).not.toMatch(/tomorrow|demain/i)
})
it("speaks of one delivery price only when the cheapest one is more than the goods", () => {
  const pickup = said("pickup", "Pick up at the store", "", 0), rider = said("delivery-rider", "Rider", "", 0)
  expect(dearDelivery([pickup, rider, next, same], 30)).toEqual({ pickup: true }); expect(dearDelivery([rider, next], 30)).toEqual({ pickup: false })
  expect(dearDelivery([next, same], 50)).toBeNull(); expect(dearDelivery([{ ...next, amount: 0 }, same], 30)).toBeNull(); expect(dearDelivery([pickup, rider], 1)).toBeNull()
})
