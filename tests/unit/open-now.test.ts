import { expect, it } from "vitest"
import { type OpenHours, openUntil } from "@/lib/open-now"
import { openHoursOf } from "@/lib/signals"

const terms: OpenHours = { zone: "Africa/Accra", unsure: ["2027-01-01"], hours: [{ days: ["mon", "fri"], from: "07:00", to: "17:30", until: "5:30 PM" }, { days: ["wed"], from: "07:00", to: "16:45", until: "4:45 PM" }] }
const at = (time: string) => openUntil(terms, Date.parse(time))

it("says until when a store is open, by the clock where it stands", () => {
  expect(at("2026-12-28T07:00Z")).toBe("5:30 PM"); expect(at("2026-12-30T16:44Z")).toBe("4:45 PM")
  expect(at("2026-12-28T06:59Z")).toBeNull(); expect(at("2026-12-28T17:30Z")).toBeNull(); expect(at("2026-12-27T12:00Z")).toBeNull()
  expect(openUntil({ ...terms, zone: "Asia/Tokyo" }, Date.parse("2026-12-27T23:00Z"))).toBe("5:30 PM") // Monday morning there.
})
it("says nothing on a date when the usual hours may not hold", () => { expect(at("2027-01-01T12:00Z")).toBeUndefined() })
it("needs a place, hours, a country with one time zone, and somebody nearby", () => {
  const place = { address: "1 Road", hours: [{ days: ["mon"], from: "07:00", to: "17:30" }] }
  const shop = (more = {}) => ({ medusa: { shipsFrom: "gh" }, signals: { place }, delivery: { closed: ["2027-01-01"] }, ...more })
  const of = (s: object, country = "gh") => openHoursOf({ shop: s, country, lang: "en" } as unknown as Parameters<typeof openHoursOf>[0])
  expect(of(shop())).toEqual({ zone: "Africa/Accra", unsure: ["2027-01-01"], hours: [{ ...place.hours[0], until: "5:30 PM" }] })
  expect(of(shop(), "ng")).toBeNull(); expect(of(shop({ signals: {} }))).toBeNull(); expect(of(shop({ medusa: { shipsFrom: "us" } }), "us")).toBeNull()
})
