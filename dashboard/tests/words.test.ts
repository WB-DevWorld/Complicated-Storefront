import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { ago } from "../src/components/when"
import { inkOn } from "../src/components/front"
import { placeOf } from "../src/names"
import { stepLink, stepsOf, untranslated } from "../src/todo"

const shop = { defaultLanguage: "en", languages: ["en"], brand: {}, content: { menu: [], footer: [], pages: [] }, seo: {} }
const left = (record: object, owner = false) => stepsOf({ ...shop, ...record }, owner).filter((s) => !s.done).map((s) => s.say)

describe("what is left to set up", () => {
  it("names everything a new shop misses, and payment only to the owner", () => {
    expect(left({})).toHaveLength(11)
    expect(left({})).not.toContain("Choose the countries where customers may pay"); expect(left({}, true)).toContain("Choose the countries where customers may pay")
  })
  it("ticks off what is there", () => {
    const now = left({ brand: { logoUrl: "https://example.test/a.png", icon: "own:///a", email: "a@example.test", tagline: { en: "Seeds" } }, content: { home: [{ kind: "newest" }], menu: [], footer: [{ label: { en: "Returns" }, to: "/pages/returns" }], pages: [{ name: "returns" }, { name: "delivery" }, { name: "privacy-policy" }, { name: "contact" }] }, seo: { home: { en: { title: "Seeds", description: "Seeds for sale" } } } })
    expect(now).toEqual([])
  })
  it("doesn't take a page whose name only begins the same for a linked one", () => {
    expect(left({ content: { footer: [{ to: "/pages/returns-old" }], pages: [{ name: "returns" }] } })).toContain("Link the pages at the bottom of the shop")
  })
  it("counts the texts that one of the shop's languages misses", () => {
    expect(untranslated({ a: { en: "Hello" }, b: [{ en: "Hi", fr: "Salut" }, { title: { en: "Yes" } }], c: { x: 1 } }, "fr", ["en", "fr"])).toBe(2)
    expect(left({ languages: ["en", "fr"], brand: { tagline: { en: "Seeds" } } })).toContain("Write the French for one text")
  })
  it("leads to the right place in the form", () => {
    expect(stepLink(3, { tab: "words", field: "content__home" })).toBe("/admin/collections/shops/3#words:content__home")
    expect(stepLink(3, { tab: "words", locale: "fr" })).toBe("/admin/collections/shops/3?locale=fr#words")
  })
})
it("names a field by the words in the form", () => expect(placeOf(["content", "home", 2, "title", "fr"])).toBe("Words and links, Home page, number 3, Title, French"))
it("writes readable words on any colour", () => { expect(inkOn("#ffffff")).toBe("#14191c"); expect(inkOn("#0d1320")).toBe("#ffffff"); expect(inkOn("#f2a516")).toBe("#14191c") })
it("says how long ago something was", () => {
  const now = Date.parse("2026-12-24T12:00:00Z")
  expect([ago("2026-12-24T11:59:50Z", now), ago("2026-12-24T11:55:00Z", now), ago("2026-12-24T09:00:00Z", now), ago("2026-12-23T12:00:00Z", now), ago("2026-01-02T12:00:00Z", now)]).toEqual(["just now", "5 minutes ago", "3 hours ago", "yesterday", "2 January 2026"])
})
it("is built with letters of its own, not with Google's", () => {
  const layout = readFileSync("src/app/(payload)/layout.tsx", "utf8")
  expect(layout).toContain("next/font/local"); expect(layout).not.toContain("next/font/google")
})
