// What a header, a menu and a footer can say, and which part of them each design draws.
import { readFileSync } from "node:fs"
import { expect, it, vi } from "vitest"
import { tree } from "@/components/catalogue/tree"
import { parseStorefronts } from "@/lib/config"
import { place } from "@/lib/page"
import { designNames } from "@/settings/brand"

vi.mock("next/font/google", () => { const font = () => ({ variable: "f" }); return { Albert_Sans: font, Inter: font, Cabin: font, Figtree: font, IBM_Plex_Sans: font, Instrument_Sans: font, Mulish: font, Urbanist: font, Work_Sans: font } })
const { frameFacts } = await import("@/commerce/frame")
const { frameOf } = await import("@/components/frame")

const raw = JSON.parse(readFileSync("config/test.json", "utf8"))[0]
const categories = tree([["c_1", "Paint", "paint", null], ["c_2", "Wood paint", "wood-paint", "c_1"]].map(([id, name, handle, up], rank) => ({ id: id!, name: name!, handle: handle!, parent_category_id: up ?? null, rank })) as never)
const shop = (brand: object, more: object = {}) => parseStorefronts([{ ...raw, languages: ["en", "fr"], defaultLanguage: "en", ...more, brand: { ...raw.brand, ...brand } }])[0]!
const facts = (brand: object, more?: object, country = "gh", lang: "en" | "fr" = "en") => frameFacts(place(shop(brand, more), country, lang), categories)

it("says how to reach the shop with what the shop gave, and nothing when it gave nothing", () => {
  const none = { phone: undefined, whatsapp: undefined, email: undefined }
  expect(facts(none).contact).toBeNull()
  expect(facts({ ...none, phone: "+233 20 000 0000" }).contact).toEqual({ phone: { text: "+233 20 000 0000", href: "tel:+233200000000" }, whatsapp: null, email: null })
  expect(facts({ ...none, whatsapp: "233200000000" }).contact).toMatchObject({ phone: null, whatsapp: { href: "https://wa.me/233200000000" } })
})
it("names the shop's pages elsewhere that people know, and no look-alike", () => {
  expect(facts({}).follow).toEqual([])
  expect(facts({ sameAs: ["https://www.facebook.com/north", "https://notx.com/north", "https://en.wikipedia.org/wiki/North", "https://x.com/north"] }).follow).toEqual([{ name: "Facebook", href: "https://www.facebook.com/north" }, { name: "X", href: "https://x.com/north" }])
})
it("names the country, its other languages and the shop's line only in the page's language", () => {
  const { country, tagline } = facts({ tagline: { en: "To your door." } }, {}, "sn", "fr")
  expect(country.name).toBe("Sénégal"); expect(tagline).toBeUndefined()
  expect(country.languages).toMatchObject([{ code: "en", name: "English" }]); expect(country.languages[0]!.href).toMatch(/\/sn\/en$/)
})
it("leads to the account only where customers can sign in, and gives the categories where staff made no menu", () => {
  const { to, nav, toCategory } = facts({})
  expect(to.account).toBeNull(); expect(to.basket).toMatch(/\/gh\/en\/basket$/); expect(toCategory(categories[0]!)).toMatch(/\/gh\/en\/categories\/paint$/)
  expect([nav.bar, nav.foot, nav.side[0]!.ways.map((x) => x.name)]).toEqual([null, null, ["Paint"]])
})
it.each(designNames)("puts a header, a footer and a bar at the thumb around every page of %s", async (design) => {
  const { header, footer, dock } = await frameOf(place(shop({ design, email: "shop@north.test" }), "gh", "en"), categories)
  expect([header, footer, dock].every(Boolean)).toBe(true)
})
