import { describe, expect, it } from "vitest"
import { ahead, arrives, arrivesBy, times, zoneOf } from "@/lib/arrives"
import type { Storefront } from "@/lib/config"
import { clockNearby, clockOf, shortFor } from "@/lib/delivery"
import type { Delivery } from "@/lib/medusa"
import { text } from "@/lib/text"
import { signalSettings } from "@/settings/signals"

/** Medusa's own conditions, word for word. */
const SAME = "Inside Greater Accra, delivered today for orders paid before 3:00 pm from Monday to Saturday; later orders go the next working day, and so do orders paid on a Sunday. We deliver Monday to Saturday. Free on orders of GHS 10,000 or more paid before 1:00 pm; a free order paid later goes the next working day."
const NEXT = "Inside Greater Accra, delivered the next working day for orders paid by 5:00 pm. Orders paid after 5:00 pm go one working day later; on a Saturday they still arrive on Monday. We deliver Monday to Saturday. Free on orders of GHS 10,000 or more."
const choice = (code: string, amount: number, description: string, facts?: object): Delivery => ({ id: code, name: code, amount, type: { code: `cb-${code}`, description }, ...(facts && { metadata: { cetech_delivery: facts } }) })
const same = choice("delivery-same-day", 80, SAME), next = choice("delivery-next-day", 50, NEXT)
const days = ["mon", "tue", "wed", "thu", "fri", "sat"], ALL = [...days, "sun"], staff = { sameDay: { areas: { en: "Accra" }, before: "12:00", days } }
const shop = (delivery: object = { days }, shipsFrom: string | undefined = "gh", signals: object = {}) => ({ medusa: { shipsFrom }, delivery, signals: signalSettings.parse(signals) }) as unknown as Storefront
// 24 December 2026 is a Thursday, and Accra keeps UTC.
const at = (o: Delivery, time: string, s = shop(), lang: "en" | "fr" = "en") => arrives(clockOf(s, o, text(lang), lang)!, Date.parse(`2026-12-${time}:00Z`))

it("says today only until the hour, and then what Medusa says happens to later orders", () => {
  expect(at(same, "24T14:59")).toBe("Pay before 3:00 PM to get it today."); expect(at(same, "24T15:00")).toBe("Too late for today: it goes the next working day.")
  // Free for this basket: it has to be paid earlier.
  expect(at({ ...same, amount: 0 }, "24T13:00")).toBe("Too late for today: it goes the next working day.")
  expect(at(same, "24T14:59", shop(), "fr")).toBe("Payez avant 15:00 pour être livré aujourd’hui."); expect(at(same, "24T15:00", shop(), "fr")).toBe("Trop tard pour aujourd’hui : départ le jour ouvrable suivant.")
  expect(at(next, "24T16:59")).toBe("Pay before 5:00 PM, or it goes one working day later."); expect(at(next, "24T17:00")).toBe("Too late for the next working day: it goes one working day later.")
})
it("never says today on a day without delivery", () => {
  expect(at(same, "27T09:00")).toBe("No delivery today: it goes the next working day."); expect(at(next, "27T18:00")).toBe("Pay before 5:00 PM, or it goes one working day later.")
  // A holiday counts from Medusa, as a date or with its name, and from the shop's own list.
  for (const [o, s] of [[choice("delivery-same-day", 80, SAME, { closed: [{ date: "2026-12-25", name: "Christmas" }], timezone: "Africa/Accra" }), shop()], [choice("delivery-same-day", 80, SAME, { closed: ["2026-12-25"] }), shop()], [same, shop({ days, closed: ["2026-12-25"] })]] as const) {
    expect(at(o, "25T09:00", s)).toBe("No delivery today: it goes the next working day."); expect(at(o, "24T09:00", s)).toBe("Pay before 3:00 PM to get it today.")
  }
})
it("says that the next working day is missed only when tomorrow is one", () => {
  const RULE = "Pay before 5:00 PM, or it goes one working day later.", LATE = "Too late for the next working day: it goes one working day later."
  // Paid on a Friday evening it comes on Monday, not on Saturday. Paid on a Saturday it comes on Monday, before the hour and after it.
  expect(at(next, "25T17:00")).toBe(LATE); for (const time of ["26T16:59", "26T17:00", "27T17:00"]) expect(at(next, time)).toBe(RULE)
  expect(at(next, "24T17:00", shop({ days, closed: ["2026-12-25"] }))).toBe(RULE); expect(at(next, "24T17:00", shop({}))).toBe(RULE)
  // Medusa's words from before 26 December, which production may still send.
  const older = choice("delivery-next-day", 50, "Inside Greater Accra, delivered the next working day for orders placed by 5:00 pm. Orders after 5:00 pm go a day later.")
  expect(at(older, "24T16:59")).toBe("Order before 5:00 PM, or it goes one working day later."); expect(at(older, "24T17:00")).toBe(LATE)
  expect(at(next, "24T17:00", shop(), "fr")).toBe("Trop tard pour le jour ouvrable suivant : départ un jour ouvrable plus tard.")
})
it("gives the rule, and no day, while nobody has said on which days it goes", () => {
  for (const time of ["24T09:00", "27T09:00"]) expect(at(same, time, shop({}))).toBe("Pay before 3:00 PM, or it goes the next working day.")
  expect(at(same, "27T15:00", shop({}))).toBe("Too late for today: it goes the next working day.")
  // The rule is what a page without a clock shows.
  expect(shortFor(same, text("en"), "en").note).toBe(at(same, "24T09:00", shop({})))
})
it("keeps the shop's clock, not the visitor's or the server's", () => {
  const tokyo = choice("delivery-same-day", 80, SAME, { timezone: "Asia/Tokyo" })
  expect(at(tokyo, "24T05:59")).toContain("to get it today"); expect(at(tokyo, "24T06:00")).toContain("Too late"); expect(at(same, "24T06:00", shop({ days }, "jp"))).toContain("Too late")
  expect(zoneOf("gh")).toBe("Africa/Accra"); for (const c of ["us", undefined]) { expect(zoneOf(c)).toBeUndefined() }
  expect(clockOf({ ...shop(), medusa: {} } as Storefront, same, text("en"), "en")).toBeUndefined()
  expect(at(choice("delivery-same-day", 80, SAME, { timezone: "Nowhere/City" }), "24T15:00")).toContain("Too late")
})
it("names no hour that Medusa doesn't name", () => {
  for (const words of ["", "Delivered today.", "Paid before noon it comes today.", "Orders placed by 5:00 pm. On Saturdays orders placed by 1:00 pm."]) expect(clockOf(shop(), choice("delivery-same-day", 80, words), text("en"), "en")).toBeUndefined()
  // Free delivery has an hour of its own in words that can't be read: the later hour would promise too much.
  const free = choice("delivery-same-day", 0, "Delivered today for orders paid before 3:00 pm. Free on orders of GHS 10,000 or more paid before noon.")
  expect(clockOf(shop(), free, text("en"), "en")).toBeUndefined(); expect(shortFor(free, text("en"), "en").note).toContain("before noon")
  for (const code of ["pickup", "delivery-station", "delivery-rider"]) expect(clockOf(shop(), choice(code, 30, NEXT), text("en"), "en")).toBeUndefined()
})
it("says what staff promise people nearby by the same clock, and nothing about later orders", () => {
  const say = (time: string) => arrives(clockNearby(shop({}, "gh", staff), text("en"), "en")!, Date.parse(`2026-12-${time}:00Z`))
  expect([say("24T11:59"), say("24T12:00"), say("27T09:00")]).toEqual(["Order before 12:00 PM to get it today.", "Too late for today.", "No delivery today."]); expect(clockNearby(shop(), text("en"), "en")).toBeUndefined()
  // Staff ticked every day. The shop itself delivers on fewer.
  const every = { sameDay: { ...staff.sameDay, days: ALL } }, near = (time: string, delivery: object) => arrives(clockNearby(shop(delivery, "gh", every), text("en"), "en")!, Date.parse(`2026-12-${time}:00Z`))
  expect(near("27T09:00", {})).toContain("today."); expect(near("27T09:00", {})).not.toBe("No delivery today."); expect(near("27T09:00", { days })).toBe("No delivery today."); expect(near("25T09:00", { days, closed: ["2026-12-25"] })).toBe("No delivery today.")
})

describe("in the browser", () => {
  const TODAY = "Pay before 3:00 PM to get it today.", LATE = "Too late for today: it goes the next working day.", SHUT = "No delivery today: it goes the next working day."
  const terms = clockOf(shop(), same, text("en"), "en")!, time = (t: string) => Date.parse(`2026-12-${t}:00Z`), HOUR = 3_600_000, none = { steady: -Infinity, wall: -Infinity }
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
it("goes by the days and the verb Medusa sends, before the shop's own setting", () => {
  const facts = { closed_weekdays: ["thursday", "sunday"], counted_from: "order" }
  expect(at(choice("delivery-same-day", 80, SAME, facts), "24T09:00")).toContain("No delivery today")
  expect(at(choice("delivery-same-day", 80, SAME, { closed_weekdays: ["sunday"], counted_from: "order" }), "24T09:00", shop({}))).toBe("Order before 3:00 PM to get it today.")
})
