import { expect, it } from "vitest"
import { closedOn } from "@/lib/days-off"
import type { Storefront } from "@/lib/config"
import type { Delivery } from "@/lib/medusa"
import { daysLine } from "@/lib/signals"
import { text } from "@/lib/text"

const WEEK_NAMES = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat"]
const choice = (closed?: unknown, code = "delivery-next-day"): Delivery => ({ id: code, name: code, type: { code: `one-${code}`, description: "" }, ...(closed !== undefined && { metadata: { cetech_delivery: { closed } } }) })
const line = (at: string, { delivery = {}, list = [choice()], lang = "en" as "en" | "fr", from = "gh" }: { delivery?: object; list?: Delivery[]; lang?: "en" | "fr"; from?: string } = {}) =>
  daysLine({ shop: { medusa: { shipsFrom: from }, delivery: { ways: ["order"], days: WEEK, ...delivery } } as unknown as Storefront, country: from, lang, t: text(lang) }, list, Date.parse(at))
const newYear = { closed: ["2027-01-01"] }, usual = "We deliver Monday to Saturday."

it("names a day without delivery from a week before until it is over", () => {
  expect(line("2026-12-24T23:59:00Z", { delivery: newYear })).toBe(usual)
  for (const at of ["2026-12-25T00:00:00Z", "2027-01-01T23:59:00Z"]) expect(line(at, { delivery: newYear })).toBe(`${usual} No deliveries on Friday 1 January.`)
  expect(line("2027-01-02T00:00:00Z", { delivery: newYear })).toBe(usual)
  expect(line("2026-12-31T12:00:00Z", { delivery: newYear, lang: "fr" })).toBe("Nous livrons du lundi au samedi. Pas de livraison le vendredi 1er janvier.")
  expect(line("2026-12-31T12:00:00Z", { delivery: { ...newYear, days: undefined } })).toBe("No deliveries on Friday 1 January.")
})
it("takes the days Medusa sends, once each and in order, and none that has no delivery anyway", () => {
  const sent = [choice([{ date: "2026-12-26", name: "Boxing Day" }, "2026-12-25", { date: "2026-12-27", name: "A Sunday" }]), choice(["2026-12-25"], "delivery-station")]
  expect(line("2026-12-22T12:00:00Z", { delivery: { closed: ["2026-12-25"] }, list: sent })).toBe(`${usual} No deliveries on Friday 25 December and Saturday 26 December.`)
  expect(line("2026-12-22T12:00:00Z", { list: sent, lang: "fr" })).toContain("Pas de livraison le vendredi 25 décembre et le samedi 26 décembre.")
  // Picking up has nothing to do with it.
  expect(line("2026-12-22T12:00:00Z", { list: [choice(["2026-12-25"], "pickup")] })).toBeNull()
})
it("takes Medusa's own weekdays and time zone before the shop's setting", () => {
  const facts = (more: object, code?: string) => ({ ...choice(undefined, code), metadata: { cetech_delivery: more } }) as Delivery, off = { closed_weekdays: ["saturday", "sunday"] }, on = "2026-12-22T12:00:00Z"
  expect(line(on, { list: [facts(off), facts({ closed_weekdays: null }, "delivery-station")] })).toBe("We deliver Monday to Friday."); expect(line(on, { list: [facts(off)], delivery: { days: undefined } })).toBe("We deliver Monday to Friday.")
  // A Saturday is no news then. Choices that differ, or days we can't read, leave the setting.
  expect(line(on, { list: [facts({ ...off, closed: ["2026-12-26"] })] })).toBe("We deliver Monday to Friday.")
  for (const list of [[facts(off), facts({ closed_weekdays: ["sunday"] }, "delivery-same-day")], [facts({ closed_weekdays: ["sun"] })], [facts({ closed_weekdays: WEEK_NAMES })]]) expect(line(on, { list })).toBe(usual)
  expect(line("2027-01-01T16:00:00Z", { delivery: newYear, list: [facts({ timezone: "Asia/Tokyo" })] })).toBe(usual); expect(line("2027-01-01T16:00:00Z", { delivery: newYear, list: [facts({ timezone: "Nowhere/City" })] })).toContain("1 January")
})
it("passes over what isn't a date", () => {
  for (const closed of ["2026-12-25", null, {}, [null, 5, "soon", "2026-02-30", { name: "Christmas" }]]) expect(closedOn(choice(closed))).toEqual([])
  expect(closedOn({ ...choice(), metadata: null })).toEqual([])
})
it("goes by the date where the goods are", () => {
  // Ten in the morning of the second in Tokyo, and still the first in London.
  expect(line("2027-01-01T16:00:00Z", { delivery: newYear, from: "jp" })).toBe(usual); expect(line("2027-01-01T16:00:00Z", { delivery: newYear, from: "gb" })).toContain("1 January")
})
