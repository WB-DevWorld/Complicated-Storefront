// What Medusa's staging sent with its delivery choices on 28 December 2026, at 17:17 (its release c72c2a7, CM-060 to CM-064).
import { expect, it } from "vitest"
import { arrives, dayPromised } from "@/lib/arrives"
import type { Storefront } from "@/lib/config"
import { clockOf, keptNow, shortFor } from "@/lib/delivery"
import { factsFor } from "@/lib/delivery-facts"
import type { Delivery } from "@/lib/medusa"
import { daysLine } from "@/lib/signals"
import { text } from "@/lib/text"

const NEXT_FR = "Dans le Grand Accra, livraison le jour ouvrable suivant pour les commandes payées jusqu’à 17 h. Payée après 17 h, la commande part un jour ouvrable plus tard ; le samedi, elle arrive quand même lundi. Nous livrons du lundi au samedi. Pas de livraison le vendredi 1er janvier. Gratuit à partir de 10 000 GHS d’achats."
const BUS_FR = "Pour 30 GHS, nous la déposons à la gare routière d’Accra de votre choix (une gare qui dessert votre région). La gare vous appelle pour vous dire son propre tarif, que vous lui payez. Si vous n’êtes pas d’accord avec la gare, nous vous remboursons et ramenons les articles à notre entrepôt."
const ACCRA = { province: "Greater Accra", inside: true }, zone = { timezone: "Africa/Accra" }, seller = "cetech"
const pickup = { id: "pickup", name: "Pick up at the CETECH Ghana store", amount: 0, type: { code: "cetech-pickup", description: "Collect it yourself, free" }, metadata: { company: "cetech", cetech_delivery: { ...zone, seller, area: null, arrives: null, order_by: null, free_before: null, counted_from: null, closed_weekdays: ["sunday"], short_name: { en: "Pick up at the store", fr: "Retrait au magasin" } } } }
const next = { id: "next", name: "Next-day delivery in Greater Accra from CETECH Ghana", amount: 50, type: { code: "cetech-delivery-next-day", description: "Inside Greater Accra, delivered the next working day for orders paid by 5:00 pm. Orders paid after 5:00 pm go one working day later; on a Saturday they still arrive on Monday. We deliver Monday to Saturday. No deliveries on Friday 1 January. Free on orders of GHS 10,000 or more." }, metadata: { company: "cetech", cetech_delivery: {
  ...zone, seller, area: ACCRA, arrives: "next_working_day", order_by: "17:00", free_before: null, counted_from: "payment", included: true, closed_weekdays: ["sunday"], closed: [{ date: "2027-01-01", name: "New Year holiday" }], open: [], day_if_paid_now: "2026-12-30", short_name: { en: "Next working day in Greater Accra", fr: "Jour ouvrable suivant, Grand Accra" }, description_fr: NEXT_FR } } }
const bus = { id: "bus", name: "Outside Greater Accra, by bus from CETECH Ghana", amount: 30, type: { code: "cetech-delivery-station", description: "GHS 30 takes it to the Accra station you choose (one that sends goods to your area). The station calls you with its fare to you, which you pay them. If you don't agree with the station, we refund you and take the goods back to our warehouse." }, metadata: { company: "cetech", cetech_delivery: { ...zone, seller, area: { province: "Greater Accra", inside: false }, arrives: null, order_by: null, free_before: null, counted_from: null, closed_weekdays: null, short_name: { en: "Outside Greater Accra, by bus", fr: "Hors du Grand Accra, par bus" }, description_fr: BUS_FR } } }
/** Not in that answer, because it was too late for it. From Medusa's code of the same release. */
const same = { id: "same", name: "Same-day delivery in Greater Accra from CETECH Ghana", amount: 80, type: { code: "cetech-delivery-same-day", description: "Inside Greater Accra, delivered today for orders paid before 3:00 pm from Monday to Saturday; later orders go the next working day, and so do orders paid on a Sunday." }, metadata: { cetech_delivery: { ...next.metadata.cetech_delivery, arrives: "same_day", order_by: "15:00", free_before: "13:00", included: false, short_name: { en: "Same day in Greater Accra", fr: "Le jour même, Grand Accra" }, description_fr: "Aujourd’hui." } } }

const shop = (fromMedusa?: boolean) => ({ medusa: { shipsFrom: "gh" }, delivery: { ways: ["order"], days: ["mon", "tue", "wed", "thu", "fri", "sat"], closed: ["2027-01-01"], fromMedusa } }) as unknown as Storefront
const at = (time: string) => Date.parse(`${time}Z`), on = shop(true), off = shop()
const say = (o: Delivery, lang: "en" | "fr" = "fr", s = on, sellers = ["CETECH Ghana"]) => shortFor(factsFor(s, o), text(lang), lang, sellers)
const day = (o: Delivery, time: string, s = on) => dayPromised(clockOf(s, factsFor(s, o), text("en"), "en")!, at(time))
const facts = (o: Delivery, more: object): Delivery => ({ ...o, metadata: { ...o.metadata, cetech_delivery: { ...(o.metadata!.cetech_delivery as object), ...more } } })

it("changes nothing until the shop's record switches it on", () => {
  const before = (o: Delivery) => { const { short_name: _, description_fr: __, arrives: ___, included: ____, open: _____, ...had } = o.metadata!.cetech_delivery as Record<string, unknown>; return { ...o, metadata: { ...o.metadata, cetech_delivery: had } } }
  for (const o of [pickup, next, bus, same]) expect(factsFor(off, o)).toEqual(before(o))
  expect(say(next, "fr", off)).toMatchObject({ name: "Jour ouvrable suivant, Greater Accra", more: text("fr").nextDayBody })
  expect(factsFor(off, { ...next, metadata: null })).toEqual({ ...next, metadata: null })
})
it("says Medusa's short names and French conditions, and its own words for picking up", () => {
  expect(say(next)).toEqual({ name: "Jour ouvrable suivant, Grand Accra", note: "Payez avant 17:00, sinon départ un jour ouvrable plus tard.", more: NEXT_FR })
  expect(say(bus)).toEqual({ name: "Hors du Grand Accra, par bus", note: "La gare ajoute son propre tarif, que vous lui payez.", more: BUS_FR })
  expect(say(pickup)).toEqual({ name: "Retrait au magasin", note: "Venez une fois que nous avons confirmé que votre commande est prête." })
  // English reads as it did.
  for (const o of [pickup, next, bus, same]) expect(say(o, "en")).toEqual(say(o, "en", off))
  // With several sellers the name has to say who sends, and Medusa's short one doesn't.
  for (const sellers of [["CETECH Ghana", "Other Ltd"], []]) expect(say(next, "en", on, sellers).name).toBe(next.name)
})
it("shows the English conditions when somebody changed them and Medusa has no French for them", () => {
  const { description_fr: _, ...left } = next.metadata.cetech_delivery, edited = { ...next, type: { ...next.type, description: "Paid by 5:00 pm it comes the next working day, but not to Tema." }, metadata: { cetech_delivery: left } }
  expect(say(edited).more).toBe(edited.type.description); expect(say(edited, "fr", off).more).toBe(text("fr").nextDayBody)
  // Medusa's French is missing for picking up on staging. There our own words stand anyway.
  expect(say(pickup).note).toBe(text("fr").pickupNote)
})
it("counts the minute that Medusa says still counts", () => {
  expect([day(next, "2026-12-29T17:00:59"), day(next, "2026-12-29T17:01:00")]).toEqual(["2026-12-30", "2026-12-31"]); expect(day(next, "2026-12-29T17:00:59", off)).toBe("2026-12-31")
  // In that minute "before 5:00 PM" would be wrong.
  expect(arrives(clockOf(on, next, text("en"), "en")!, at("2026-12-29T17:00:30"))).toBe("Pay now and it arrives on Wednesday 30 December.")
  expect(keptNow(on, [same, next], at("2026-12-29T14:59:59"))).toHaveLength(2); expect(keptNow(on, [same, next], at("2026-12-29T15:00:00"))).toEqual([next])
})
it("delivers on a single day that is open, whatever closes it", () => {
  // New Year's Day is closed by Medusa's list and ours, and 3 January is a Sunday.
  const open = facts(next, { open: [{ date: "2027-01-01", name: "" }, { date: "2027-01-03", name: "Stock day" }] })
  expect([day(next, "2026-12-31T09:00:00"), day(open, "2026-12-31T09:00:00"), day(open, "2027-01-02T09:00:00")]).toEqual(["2027-01-02", "2027-01-01", "2027-01-03"]); expect(day(open, "2026-12-31T09:00:00", off)).toBe("2027-01-02")
  const line = (list: Delivery[], s = on) => daysLine({ shop: s, country: "gh", lang: "en", t: text("en") }, list.map((o) => factsFor(s, o)), at("2026-12-28T17:00:00"))
  expect(line([next, bus])).toContain("No deliveries on Friday 1 January."); expect(line([open, bus])).toBe("We deliver Monday to Saturday."); expect(line([open, bus], off)).toContain("No deliveries on Friday 1 January.")
})
it("names the day by Medusa's promise when its sentence says it another way", () => {
  const other = { ...next, type: { ...next.type, description: "Paid by 5:00 pm, it comes on our next round." } }
  expect(arrives(clockOf(on, other, text("en"), "en")!, at("2026-12-28T17:17:00"))).toBe("Pay now and it arrives on Wednesday 30 December.")
  expect(clockOf(off, factsFor(off, other), text("en"), "en")!.dated).toBeUndefined()
})
it("names the same day as Medusa's day_if_paid_now", () => {
  for (const s of [on, off]) expect(day(next, "2026-12-28T17:17:00", s)).toBe(next.metadata.cetech_delivery.day_if_paid_now)
})
