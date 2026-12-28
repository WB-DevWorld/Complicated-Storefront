import { readdirSync, readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { chargedIn, chargeOf, decidedFor, waysToPay, worthStops } from "@/lib/abroad"
import { parseStorefronts } from "@/lib/config"
import { merge } from "@/lib/published"
import { convert, readRates } from "@/lib/rates"
import { postcodeFits, regionIn } from "@/lib/regions"

const [north] = JSON.parse(readFileSync("config/test.json", "utf8")), of = (more: object) => parseStorefronts([{ ...north, ...more }])[0]!

it("is off in every shop", () => {
  for (const f of readdirSync("config").filter((x) => /^cetech/.test(x))) for (const s of parseStorefronts(JSON.parse(readFileSync(`config/${f}`, "utf8")))) {
    expect(s.abroad, f).toEqual({}); expect(s.checkoutCountries.filter((c) => c !== s.medusa.shipsFrom), f).toEqual([])
  }
})
it("opens a country abroad only once somebody decided who pays its duty", () => {
  const shop = of({ abroad: { us: { duties: "customer" } } })
  expect(["gh", "us", "gb"].map((c) => decidedFor(shop, c))).toEqual([true, true, false])
  // A shop that doesn't say where its goods leave from has no abroad.
  expect(decidedFor(of({ abroad: {}, medusa: { ...north.medusa, shipsFrom: undefined } }), "gb")).toBe(true)
})
it("offers abroad only a way that names the currency", () => {
  const [a, b] = north.payments, shop = of({ payments: [{ ...a, currencies: ["ghs"] }, { ...b, currencies: undefined }] })
  expect(waysToPay(shop, "GHS", "gh")).toHaveLength(2); expect(waysToPay(shop, "usd", "us")).toEqual([]); expect(waysToPay(shop, "ghs", "us")).toHaveLength(1)
})
it("keeps the limits, both ends included", () => {
  const shop = of({ abroad: { us: { duties: "shop", goodsFrom: 50, goodsTo: 100 } } })
  expect([49.99, 50, 100, 100.01].map((n) => worthStops(shop, "us", n))).toEqual([true, false, false, true]); expect(worthStops(shop, "gh", 1)).toBe(false)
  expect(() => of({ abroad: { us: { duties: "shop", goodsFrom: 5, goodsTo: 4 } } })).toThrow()
})
it("believes a charge only when it is whole and belongs to the total", () => {
  const c = { currency_code: "GHS", amount: "1665.01", rate: 11.8929, rate_date: "2026-12-24" }, read = (x: unknown) => chargeOf({ data: { cetech_charge: x } }, "ghs", 140)
  expect(read(c)).toEqual({ currency: "ghs", amount: 1665.01, rate: 11.8929, day: "2026-12-24" })
  for (const bad of [undefined, null, {}, { ...c, amount: 140 }, { ...c, amount: "x" }, { ...c, rate: 0 }, { ...c, currency_code: "usd" }, { ...c, rate_date: "today" }]) expect(read(bad)).toBeNull()
  expect(chargedIn({ chargedIn: "ghs" }, "USD")).toBe("ghs"); expect(chargedIn({ chargedIn: "ghs" }, "GHS")).toBeUndefined(); expect(chargedIn({}, "usd")).toBeUndefined()
})
it("takes none of it from the dashboard", () => {
  Object.assign(process.env, { MEDUSA_URL: "http://m", NORTH_KEY: "a", NORTH_EDGE_KEY: "c", SETTINGS_MAY_SELL: "*" })
  const file = parseStorefronts([north]), asked = { ...north, abroad: { gb: { duties: "shop" } }, payments: north.payments.map((p: object) => ({ ...p, currencies: ["eur"], chargedIn: "eur" })) }
  const [shop] = merge(file, file, { storefronts: [asked], drafts: [] }).list
  expect(shop!.abroad).toEqual(file[0]!.abroad); expect(shop!.payments).toEqual(file[0]!.payments)
  delete process.env.SETTINGS_MAY_SELL
})
it("knows a postcode and a state", () => {
  for (const [c, good, bad] of [["us", "78701-1234", "7870"], ["ca", "k1a 0b1", "K1A"], ["gb", "SW1A 1AA", "SW1A"]] as const) { expect(postcodeFits(c, good)).toBe(true); expect(postcodeFits(c, bad)).toBe(false); expect(postcodeFits(c, "")).toBe(false) }
  expect(postcodeFits("tg", "")).toBe(true); expect(regionIn("us", "texas")).toBe("Texas"); expect(regionIn("us", "Accra")).toBeNull()
})
it("reads rates that come as rows, and leaves out a currency whose row is older", () => {
  const row = (quote: string, rate: number, date = "2026-12-24") => ({ date, base: "USD", quote, rate }), now = Date.parse("2026-12-24T10:00:00Z")
  const rates = readRates([row("NGN", 1500, "2026-12-22"), row("GHS", 12), row("GBP", 0.8)])
  expect(convert(rates, 10, "usd", "ghs", now)).toBe(120); expect(convert(rates, 12, "ghs", "gbp", now)).toBeCloseTo(0.8); expect(convert(rates, 1, "usd", "ngn", now)).toBeNull()
  expect(readRates([])).toBeNull(); expect(readRates([{}])).toBeNull()
})
