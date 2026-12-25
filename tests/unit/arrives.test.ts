import { describe, expect, it } from "vitest"
import { ahead, arrives, arrivesBy, times, zoneOf } from "@/lib/arrives"
import type { Storefront } from "@/lib/config"
import { clockNearby, clockOf, shortFor } from "@/lib/delivery"
import type { Delivery } from "@/lib/medusa"
import { text } from "@/lib/text"
import { signalSettings } from "@/settings/signals"

/** Medusa's own conditions, word for word. */
const SAME = "Inside Greater Accra, delivered today for orders paid before 3:00 pm; later orders go the next working day. Free on orders of GHS 10,000 or more paid before 1:00 pm; a free order paid later goes the next working day."
const NEXT = "Inside Greater Accra, delivered the next working day for orders placed by 5:00 pm. Orders after 5:00 pm go a day later. Free on orders of GHS 10,000 or more."
const choice = (code: string, amount: number, description: string, facts?: object): Delivery => ({ id: code, name: code, amount, type: { code: `cb-${code}`, description }, ...(facts && { metadata: { cetech_delivery: facts } }) })
const same = choice("delivery-same-day", 80, SAME), next = choice("delivery-next-day", 50, NEXT)
const days = ["mon", "tue", "wed", "thu", "fri", "sat"], staff = { sameDay: { areas: { en: "Accra" }, before: "12:00", days } }
const shop = (signals: object = {}, shipsFrom: string | undefined = "gh") => ({ medusa: { shipsFrom }, signals: signalSettings.parse(signals) }) as unknown as Storefront
// 24 December 2026 is a Thursday, and Accra keeps UTC.
const at = (o: Delivery, time: string, s = shop(staff), lang: "en" | "fr" = "en") => arrives(clockOf(s, o, text(lang), lang)!, Date.parse(`2026-12-${time}:00Z`))

it("says today only until the hour, and then what Medusa says happens to later orders", () => {
  expect(at(same, "24T14:59")).toBe("Pay before 3:00 PM to get it today."); expect(at(same, "24T15:00")).toBe("Too late for today: it goes the next working day.")
  // Free for this basket: it has to be paid earlier.
  expect(at({ ...same, amount: 0 }, "24T13:00")).toBe("Too late for today: it goes the next working day.")
  expect(at(same, "24T14:59", shop(staff), "fr")).toBe("Payez avant 15:00 pour être livré aujourd’hui."); expect(at(same, "24T15:00", shop(staff), "fr")).toBe("Trop tard pour aujourd’hui : départ le jour ouvrable suivant.")
  expect(at(next, "24T16:59")).toBe("Order before 5:00 PM, or it goes a day later."); expect(at(next, "24T17:00")).toBe("Too late for the next working day: it goes a day later.")
})
it("never says today on a day without delivery", () => {
  expect(at(same, "27T09:00")).toBe("No delivery today: it goes the next working day."); expect(at(next, "27T18:00")).toBe("Order before 5:00 PM, or it goes a day later.")
  const holiday = choice("delivery-same-day", 80, SAME, { days, closed: ["2026-12-25"], time_zone: "Africa/Accra" })
  expect(at(holiday, "25T09:00", shop())).toBe("No delivery today: it goes the next working day."); expect(at(holiday, "24T09:00", shop())).toBe("Pay before 3:00 PM to get it today.")
})
it("gives the rule, and no day, while nobody has said on which days it goes", () => {
  for (const time of ["24T09:00", "27T09:00"]) expect(at(same, time, shop())).toBe("Pay before 3:00 PM, or it goes the next working day.")
  expect(at(same, "27T15:00", shop())).toBe("Too late for today: it goes the next working day.")
  // The rule is what a page without a clock shows.
  expect(shortFor(same, text("en"), "en").note).toBe(at(same, "24T09:00", shop()))
})
it("keeps the shop's clock, not the visitor's or the server's", () => {
  const tokyo = choice("delivery-same-day", 80, SAME, { time_zone: "Asia/Tokyo" })
  expect(at(tokyo, "24T05:59")).toContain("to get it today"); expect(at(tokyo, "24T06:00")).toContain("Too late"); expect(at(same, "24T06:00", shop(staff, "jp"))).toContain("Too late")
  expect(zoneOf("gh")).toBe("Africa/Accra"); for (const c of ["us", undefined]) { expect(zoneOf(c)).toBeUndefined() }
  expect(clockOf({ ...shop(staff), medusa: {} } as Storefront, same, text("en"), "en")).toBeUndefined()
  expect(at(choice("delivery-same-day", 80, SAME, { time_zone: "Nowhere/City" }), "24T15:00")).toContain("Too late")
})
it("names no hour that Medusa doesn't name", () => {
  for (const words of ["", "Delivered today.", "Paid before noon it comes today.", "Orders placed by 5:00 pm. On Saturdays orders placed by 1:00 pm."]) expect(clockOf(shop(staff), choice("delivery-same-day", 80, words), text("en"), "en")).toBeUndefined()
  // Free delivery has an hour of its own in words that can't be read: the later hour would promise too much.
  const free = choice("delivery-same-day", 0, "Delivered today for orders paid before 3:00 pm. Free on orders of GHS 10,000 or more paid before noon.")
  expect(clockOf(shop(staff), free, text("en"), "en")).toBeUndefined(); expect(shortFor(free, text("en"), "en").note).toContain("before noon")
  for (const code of ["pickup", "delivery-station", "delivery-rider"]) expect(clockOf(shop(staff), choice(code, 30, NEXT), text("en"), "en")).toBeUndefined()
})
it("says what staff promise people nearby by the same clock, and nothing about later orders", () => {
  const say = (time: string) => arrives(clockNearby(shop(staff), text("en"), "en")!, Date.parse(`2026-12-${time}:00Z`))
  expect([say("24T11:59"), say("24T12:00"), say("27T09:00")]).toEqual(["Order before 12:00 PM to get it today.", "Too late for today.", "No delivery today."]); expect(clockNearby(shop(), text("en"), "en")).toBeUndefined()
})

describe("in the browser", () => {
  const TODAY = "Pay before 3:00 PM to get it today.", LATE = "Too late for today: it goes the next working day.", SHUT = "No delivery today: it goes the next working day."
  const terms = clockOf(shop(staff), same, text("en"), "en")!, time = (t: string) => Date.parse(`2026-12-${t}:00Z`), HOUR = 3_600_000, none = { steady: -Infinity, wall: -Infinity }
  /** A page made at `made` and looked at `open` hours later, by a clock that is `wrong` hours off. `slept`: hours the steady clock missed. `kept`: the page's age when it loaded. */
  const look = (made: string, open: number, { wrong = 0, slept = 0, kept = 0 } = {}) => {
    const loaded = time(made) + (kept + wrong) * HOUR
    return arrivesBy(terms, times(ahead(none, time(made), 500, loaded), 500 + (open - slept) * HOUR, loaded + open * HOUR))
  }
  it("goes on with the time that passed, on a phone whose clock is behind", () => {
    expect(look("24T14:00", 0.5, { wrong: -24 })).toBe(TODAY); expect(look("24T14:00", 1, { wrong: -24 })).toBe(LATE); expect(look("26T14:00", 11, { wrong: -5 })).toBe(SHUT)
    // A new day, by the shop's time.
    expect(look("24T16:00", 9)).toBe(TODAY)
  })
  it("never comes back to today by a clock that is ahead", () => {
    expect(look("24T15:00", 0, { wrong: 10 })).toBe(LATE); expect(look("24T14:00", 1.5, { wrong: 10 })).toBe(LATE); expect(look("27T09:00", 0, { wrong: 24 })).toBe(SHUT)
  })
  it("counts the hours a phone slept, whatever its clock says", () => { for (const wrong of [-24, 0, 8]) expect(look("24T14:00", 2, { slept: 2, wrong }), String(wrong)).toBe(LATE) })
  it("takes a kept page only to a more careful sentence", () => {
    expect(look("24T14:00", 0, { kept: 2 })).toBe(LATE); expect(look("26T14:00", 0, { kept: 20 })).toBe(SHUT); expect(look("24T15:00", 0, { kept: 18 })).toBe(LATE)
  })
  it("knows on going back that time has passed since that page was made", () => {
    const first = ahead(none, time("24T14:00"), 0, 0), back = ahead(first, time("24T14:00"), 2 * HOUR, 2 * HOUR)
    expect(arrivesBy(terms, times(back, 2 * HOUR, 2 * HOUR))).toBe(LATE)
  })
})
