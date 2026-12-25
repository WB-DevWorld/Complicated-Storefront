import { beforeEach, expect, it, vi } from "vitest"
import type { Storefront } from "@/lib/config"
import type { Delivery } from "@/lib/medusa"
import { clock, countsOf, customersOf, daysLine, daysText, placeOf, roundly, sameDayOf } from "@/lib/signals"
import { text } from "@/lib/text"
import { askSold, mostSold } from "@/measure/sold"
import { countPieces, take } from "@/measure/tally"
import { isOpen, TURN, viewing } from "@/measure/viewing"
import { type Signals, signalSettings } from "@/settings/signals"

const shop = (signals: object = {}, more: object = {}) => ({ id: "north", defaultLanguage: "en", languages: ["en", "fr"], medusa: { shipsFrom: "gh" }, measure: false, preview: false, signals: signalSettings.parse(signals) as Signals, ...more }) as unknown as Storefront
const at = (s: Storefront, country = "gh", lang: "en" | "fr" = "en") => ({ shop: s, country, lang })

beforeEach(() => {
  const all = globalThis as unknown as Record<string, object>
  Object.assign(all.__tally!, { rows: new Map(), baskets: new Map(), sending: undefined }); Object.assign(all.__sold!, { sold: {}, said: undefined }); Object.assign(all.__viewing!, { turn: 0, now: new Map(), before: new Map() })
  vi.useRealTimers(); vi.unstubAllGlobals(); vi.stubEnv("SETTINGS_URL", "http://dashboard.test"); vi.stubEnv("SETTINGS_KEY", "k")
})
const dashboardSays = async (shops: object) => { vi.stubGlobal("fetch", async () => Response.json({ shops })); await askSold() }

it("shows nothing until staff switch it on", () => {
  const off = shop()
  expect(countsOf(off, "prod_1")).toEqual({ sold: null, viewing: null }); expect(customersOf(at(off))).toBeNull(); expect(sameDayOf(at(off))).toBeNull(); expect(placeOf(at(off))).toBeNull()
})
it("says how many were sold only from what the dashboard added up, and only from staff's lowest number on", async () => {
  const s = shop({ sold: { least: 5, days: 30 } })
  expect(countsOf(s, "prod_1").sold).toBeNull()
  await dashboardSays({ north: { prod_1: 5, prod_2: 4 } })
  expect(countsOf(s, "prod_1").sold).toEqual({ pieces: 5, days: 30 }); expect(countsOf(s, "prod_2").sold).toBeNull(); expect(countsOf(s, "constructor").sold).toBeNull()
  // The last figures stay when the dashboard is away.
  vi.spyOn(console, "error").mockImplementation(() => {}); vi.stubGlobal("fetch", async () => new Response(null, { status: 500 })); await askSold()
  expect(countsOf(s, "prod_1").sold?.pieces).toBe(5)
  expect(mostSold(s, 9)).toEqual(["prod_1"]); expect(mostSold(shop({ sold: { least: 1, days: 30 } }), 1)).toEqual(["prod_1"]); expect(mostSold(shop({}), 9)).toEqual([])
})
it("adds up the pieces of an order once, without a word about the customer", () => {
  const w = { shop: shop({ sold: {} }), country: "gh" }, items = [{ product_id: "prod_1", quantity: 3 }, { product_id: "prod_1", quantity: 2 }, { product_id: "constructor", quantity: 1 }, { product_id: null, quantity: 9 }, { product_id: "ama@example.test", quantity: 1 }]
  countPieces(w, "cart_1", items); countPieces(w, "cart_1", items)
  const { totals } = take()!
  expect(totals).toEqual([{ shop: "north", day: new Date().toISOString().slice(0, 10), country: "gh", steps: {}, sources: {}, emptyFor: {}, sold: { prod_1: 5, constructor: 1 } }])
  expect(JSON.stringify(totals)).not.toMatch(/cart_|ama/)
})
it("adds up nothing for a shop that didn't ask, a draft, or a server without a dashboard", () => {
  const items = [{ product_id: "prod_1", quantity: 1 }]
  countPieces({ shop: shop(), country: "gh" }, "a", items); countPieces({ shop: shop({ sold: {} }, { preview: true }), country: "gh" }, "b", items)
  vi.stubEnv("SETTINGS_URL", ""); countPieces({ shop: shop({ sold: {} }), country: "gh" }, "c", items)
  expect(take()).toBeUndefined()
})
it("counts open pages turn by turn, and forgets them", () => {
  vi.useFakeTimers({ now: 100 * TURN })
  const s = shop({ viewing: { least: 2 } })
  isOpen("north", "p"); isOpen("north", "p"); isOpen("south", "p"); isOpen("north", "q")
  expect(viewing("north", "p")).toBe(0)
  vi.advanceTimersByTime(TURN)
  expect(viewing("north", "p")).toBe(2); expect(countsOf(s, "p").viewing).toEqual({ now: 2 }); expect(countsOf(s, "q").viewing).toEqual({ now: null })
  isOpen("north", "p"); vi.advanceTimersByTime(TURN); expect(countsOf(s, "p").viewing).toEqual({ now: null })
  vi.advanceTimersByTime(5 * TURN); expect(viewing("north", "p")).toBe(0)
  expect(signalSettings.safeParse({ viewing: { least: 1 } }).success).toBe(false)
})
it("never rounds customers up", () => {
  expect([7, 99, 500, 1240, 10_432, 99_999].map((n) => roundly(n, "en"))).toEqual(["7", "99", "500", "1,200+", "10,000+", "99,000+"])
})
it("says days in few words", () => {
  expect(daysText(["mon", "tue", "thu", "fri", "sat"], "en")).toBe("Monday, Tuesday, Thursday – Saturday"); expect(daysText(["wed"], "fr")).toBe("Mercredi")
})
it("offers the same day and the store only where the goods are", () => {
  const s = shop({ sameDay: { areas: { en: "Accra" }, before: "12:00", days: ["tue", "mon"] }, place: { address: "1 Test Street, Accra", hours: [{ days: ["mon", "tue", "thu", "fri", "sat"], from: "07:00", to: "17:30" }, { days: ["wed"], from: "07:00", to: "16:45" }] } })
  expect(sameDayOf(at(s))).toEqual({ areas: { en: "Accra" }, before: "12:00 PM", days: "Mon, Tue", to: undefined })
  expect(placeOf(at(s))).toMatchObject({ address: "1 Test Street, Accra", closed: "Sunday", hours: [{ time: "7:00 AM – 5:30 PM" }, { days: "Wednesday", time: "7:00 AM – 4:45 PM" }] })
  expect(placeOf(at(s))!.map).toContain("1+Test+Street")
  expect(sameDayOf(at(s, "de"))).toBeNull(); expect(placeOf(at(s, "de"))).toBeNull()
})
it("says on which days it delivers, near the shop only and not when everything is picked up", () => {
  const line = (days: string[] | undefined, lang: "en" | "fr" = "en", country = "gh", codes = ["one-delivery-next-day", "one-pickup"]) => {
    const s = { ...shop(), delivery: { ways: ["order"], days } } as unknown as Storefront
    return daysLine({ shop: s, country, lang, t: text(lang) }, codes.map((code) => ({ id: code, name: code, type: { code } }) as Delivery))
  }
  const week = ["mon", "tue", "wed", "thu", "fri", "sat"]
  expect(line(week)).toBe("We deliver Monday to Saturday."); expect(line(week, "fr")).toBe("Nous livrons du lundi au samedi.")
  expect(line(["mon", "wed", "fri"])).toBe("We deliver on Monday, Wednesday, and Friday."); expect(line(["sat"], "fr")).toBe("Nous livrons le samedi.")
  expect(line(undefined)).toBeNull(); expect(line(week, "en", "de")).toBeNull(); expect(line(week, "en", "gh", ["one-pickup"])).toBeNull(); expect(line(week, "en", "gh", [])).toBeNull()
})
it("says the hour as people there write it", () => { expect(clock("15:00", "en")).toBe("3:00 PM"); expect(clock("07:05", "fr")).toBe("7:05") })
it("takes Google's rating only with the number of reviews behind it, and shows no mark nobody ticked", () => {
  const google = (more: object) => signalSettings.safeParse({ google: { url: "https://maps.example.com/x", ...more } }).success
  expect([google({}), google({ rating: 4.6, count: 320 }), google({ rating: 4.6 }), google({ rating: 5.1, count: 3 })]).toEqual([true, true, false, false])
  expect(signalSettings.parse({}).marks).toEqual([])
})
it("refuses opening times that can't be", () => {
  const place = (hours: object[]) => signalSettings.safeParse({ place: { address: "x", hours } }).success
  expect(place([{ days: ["mon"], from: "18:00", to: "07:00" }])).toBe(false); expect(place([{ days: ["mon"], from: "07:00", to: "12:00" }, { days: ["mon"], from: "13:00", to: "18:00" }])).toBe(false); expect(place([{ days: ["mon"], from: "7", to: "18:00" }])).toBe(false)
})
