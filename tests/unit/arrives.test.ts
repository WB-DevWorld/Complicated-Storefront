import { describe, expect, it } from "vitest"
import { ahead, arrives, arrivesBy, dayPromised, momentIn, times, zoneOf } from "@/lib/arrives"
import type { Storefront } from "@/lib/config"
import { clockNearby, clockOf, keptNow, shortFor } from "@/lib/delivery"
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
})
it("never says today on a day without delivery", () => {
  expect(at(same, "27T09:00")).toBe("No delivery today: it goes the next working day.")
  // A holiday counts from Medusa, as a date or with its name, and from the shop's own list.
  for (const [o, s] of [[choice("delivery-same-day", 80, SAME, { closed: [{ date: "2026-12-25", name: "Christmas" }], timezone: "Africa/Accra" }), shop()], [choice("delivery-same-day", 80, SAME, { closed: ["2026-12-25"] }), shop()], [same, shop({ days, closed: ["2026-12-25"] })]] as const) {
    expect(at(o, "25T09:00", s)).toBe("No delivery today: it goes the next working day."); expect(at(o, "24T09:00", s)).toBe("Pay before 3:00 PM to get it today.")
  }
})
it("names the day a delivery on the next working day comes, as ERPNext counts it", () => {
  const RULE = "Pay before 5:00 PM, or it goes one working day later."
  // The Bridge's medusa/promise.py: a day after the payment, two days after 5 pm, and from there the first day with a delivery.
  for (const [time, says] of [
    ["24T16:59", "Pay before 5:00 PM and it arrives on Friday 25 December."], ["24T17:00", "Pay now and it arrives on Saturday 26 December."],
    // Late on a Friday it comes on Monday, and on a Saturday the hour makes no difference.
    ["25T16:59", "Pay before 5:00 PM and it arrives on Saturday 26 December."], ["25T17:00", "Pay now and it arrives on Monday 28 December."], ["26T16:59", "Pay now and it arrives on Monday 28 December."], ["26T17:00", "Pay now and it arrives on Monday 28 December."],
    ["27T10:00", "Pay before 5:00 PM and it arrives on Monday 28 December."], ["27T17:00", "Pay now and it arrives on Tuesday 29 December."],
  ] as const) expect(at(next, time), time).toBe(says)
  // Before a holiday, late or not, it comes on the day after it.
  const closed = shop({ days, closed: ["2027-01-01"] }); for (const time of ["31T09:00", "31T18:00"]) expect(at(next, time, closed)).toBe("Pay now and it arrives on Saturday 2 January.")
  expect(at(next, "30T18:00", closed)).toBe("Pay now and it arrives on Saturday 2 January."); expect(at(next, "30T09:00", closed)).toBe("Pay before 5:00 PM and it arrives on Thursday 31 December.")
  expect(at(next, "24T09:00", shop(), "fr")).toBe("Payez avant 17:00 : livraison le vendredi 25 décembre."); expect(at(next, "24T18:00", shop(), "fr")).toBe("Payez maintenant : livraison le samedi 26 décembre.")
  // No day while nobody has said on which days it goes, or when a list of closed days can't be right.
  expect(at(next, "24T17:00", shop({}))).toBe(RULE); expect(at(next, "24T09:00", shop({ days, closed: Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 24 + i)).toISOString().slice(0, 10)) }))).toBe(RULE)
  // Medusa's words from before 26 December, which production may still send.
  const older = choice("delivery-next-day", 50, "Inside Greater Accra, delivered the next working day for orders placed by 5:00 pm. Orders after 5:00 pm go a day later.")
  expect(at(older, "24T16:59")).toBe("Order before 5:00 PM and it arrives on Friday 25 December."); expect(at(older, "24T17:00")).toBe("Order now and it arrives on Saturday 26 December.")
  // A choice whose words don't say "the next working day" gets no day.
  expect(at(choice("delivery-next-day", 50, "Delivered tomorrow for orders paid by 5:00 pm. Later orders go a day later."), "24T09:00")).toBe(RULE)
})
it("tells which day is promised, to see whether it has moved", () => {
  const day = (o: Delivery, time: string, s = shop()) => dayPromised(clockOf(s, o, text("en"), "en")!, Date.parse(`2026-12-${time}:00Z`))
  expect([day(same, "24T14:59"), day(same, "24T15:00"), day(same, "26T16:00"), day(next, "24T16:59"), day(next, "24T23:59"), day(next, "25T00:01")]).toEqual(["2026-12-24", "2026-12-25", "2026-12-28", "2026-12-25", "2026-12-26", "2026-12-26"])
  expect(day(same, "24T09:00", shop({}))).toBeUndefined()
})
it("agrees with the days Medusa sends itself (CETECH_Medusa pull request 97, test/delivery-promise.test.ts)", () => {
  const day = (o: Delivery, iso: string) => dayPromised(clockOf(shop({ days, closed: ["2027-01-01"] }), o, text("en"), "en")!, Date.parse(`${iso}Z`)), free = { ...same, amount: 0 }
  for (const [o, paid, arrives] of [
    [same, "2026-12-28T14:59:59", "2026-12-28"], [same, "2026-12-28T15:00:00", "2026-12-29"], [free, "2026-12-28T12:59:59", "2026-12-28"], [free, "2026-12-28T13:00:00", "2026-12-29"], [same, "2026-12-26T20:00:00", "2026-12-28"], [same, "2026-12-27T09:00:00", "2026-12-28"],
    [next, "2026-12-28T16:59:59", "2026-12-29"], [next, "2026-12-28T17:00:01", "2026-12-30"], [next, "2026-12-26T20:00:00", "2026-12-28"], [next, "2026-12-27T16:00:00", "2026-12-28"], [next, "2026-12-27T18:00:00", "2026-12-29"],
    [next, "2026-12-30T17:30:00", "2027-01-02"], [next, "2026-12-31T09:00:00", "2027-01-02"], [next, "2026-12-31T22:00:00", "2027-01-02"], [same, "2027-01-01T09:00:00", "2027-01-02"],
  ] as const) expect([paid, day(o, paid)]).toEqual([paid, arrives])
})
it("offers a delivery today only while it can be kept, and never leaves nothing", () => {
  const all = [same, next, choice("pickup", 0, "")], left = (time: string, list = all, s = shop()) => keptNow(s, list, Date.parse(`2026-12-${time}:00Z`)).map((o) => o.id)
  expect(left("24T14:59")).toEqual(all.map((o) => o.id)); for (const time of ["24T15:00", "24T23:30", "27T09:00"]) expect(left(time), time).toEqual(["delivery-next-day", "pickup"])
  expect(left("25T09:00", all, shop({ days, closed: ["2026-12-25"] }))).not.toContain("delivery-same-day")
  // Free for this basket: its hour is earlier.
  expect(left("24T13:00", [{ ...same, amount: 0 }, next])).toEqual(["delivery-next-day"])
  // Alone it stays, and so does one whose hour nobody can read: ordering never stops.
  expect(left("24T20:00", [same])).toEqual(["delivery-same-day"]); expect(left("24T20:00", [choice("delivery-same-day", 80, "Delivered today."), next])).toHaveLength(2)
  // Beside the next day, a page that shows it anyway says no more than that it is too late.
  const say = (time: string) => arrives(clockOf(shop(), same, text("en"), "en", all)!, Date.parse(`2026-12-${time}:00Z`))
  expect([say("24T14:59"), say("24T15:00"), say("27T09:00")]).toEqual(["Pay before 3:00 PM to get it today.", "Too late for today.", "No delivery today."])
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
it("names a later day on a kept page, and none by a clock that is far off", () => {
  const terms = clockOf(shop(), next, text("en"), "en")!, say = (...at: string[]) => arrivesBy(terms, at.map((x) => Date.parse(x)))
  expect(say("2026-12-24T09:00Z", "2026-12-24T18:00Z")).toBe("Pay now and it arrives on Saturday 26 December."); expect(say("2026-12-24T18:00Z", "2020-01-01T09:00Z")).toBe("Pay now and it arrives on Saturday 26 December.")
  expect(say("2026-12-24T09:00Z", "2031-01-01T09:00Z")).toBe("Pay before 5:00 PM, or it goes one working day later.")
})
it("goes by the days and the verb Medusa sends, before the shop's own setting", () => {
  const facts = { closed_weekdays: ["thursday", "sunday"], counted_from: "order" }
  expect(at(choice("delivery-same-day", 80, SAME, facts), "24T09:00")).toContain("No delivery today")
  expect(at(choice("delivery-same-day", 80, SAME, { closed_weekdays: ["sunday"], counted_from: "order" }), "24T09:00", shop({}))).toBe("Order before 3:00 PM to get it today.")
})

it("says the hour of an order in the customer's own time, and only the day where a country has several", () => {
  expect(momentIn("2026-12-31T23:30:00Z", "gh", "en")).toMatch(/^December 31, 2026 at 11:30\s?PM$/)
  expect(momentIn("2026-12-31T23:30:00Z", "ng", "en")).toMatch(/^January 1, 2027 at 12:30\s?AM$/)
  expect(momentIn("2026-12-31T23:30:00Z", "us", "en")).toBe("December 31, 2026")
})
