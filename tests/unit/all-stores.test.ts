import { afterEach, expect, it, vi } from "vitest"
import { goodOf, pricedIn, sellerOf, severalSellers, takesPart } from "@/lib/all-stores"
import type { Storefront } from "@/lib/config"
import { sellerKey } from "@/lib/seller"
import { costly } from "@/lib/limit"
import type { Product, Region } from "@/lib/medusa"
import { good } from "@/settings/all-stores"

afterEach(() => vi.unstubAllEnvs())
const s = { id: "one", excludedCountries: ["fr"], priceCountry: "us", medusa: { salesChannelId: "sc_1" } } as unknown as Storefront
const kind = (id: string, price: number | undefined, stock: number, more: object = {}) => ({ id, title: id, sku: `S-${id}`, manage_inventory: true, allow_backorder: false, inventory_quantity: stock, calculated_price: price === undefined ? undefined : { calculated_amount: price, currency_code: "ghs" }, ...more })
const product = (variants: object[], more: object = {}) => ({ id: "prod_1", title: " Drill ", handle: "drill", thumbnail: "https://pictures.test/d.jpg", metadata: { cetech_brand: "Total", company_name: "Seller & Sons Ltd", customer_secret: "never" }, variants, ...more }) as unknown as Product

it("hands over what everybody may see, at the lowest price that can be bought now", () => {
  const g = goodOf(s, "ghs", product([kind("small", 10, 0), kind("big", 30, 5), kind("mid", 20, 1)]))!
  expect(good.parse(g)).toMatchObject({ item: "prod_1", title: "Drill", brand: "Total", price: 20, from: true, inStock: true, seller: "Seller & Sons Ltd" })
  expect(JSON.stringify(g)).not.toMatch(/never|inventory|"5"/); expect(g.codes).toContain("S-big")
  expect(goodOf(s, "ghs", product([kind("small", 10, 0), kind("big", 30, 0)]))).toMatchObject({ price: 10, inStock: false })
  // No price, or one of nothing: people ask.
  for (const p of [undefined, 0]) { const g = goodOf(s, "ghs", product([kind("a", p, 5)]))!; expect([g.price, g.inStock]).toEqual([undefined, false]) }
  // A seller's picture, which only the shop can open.
  const own = `own:///${"a".repeat(64)}/pot.webp`; expect(good.parse(goodOf(s, "ghs", product([kind("a", 5, 1)], { thumbnail: own }))).picture).toBe(own)
  // Nothing odd in a product stops the others that go with it.
  expect(good.parse(goodOf(s, "ghs", product([kind("a", 5, 1, { title: "x".repeat(900) })], { thumbnail: "own:///x", title: "y".repeat(900), metadata: { company_name: "公司", cetech_local_texts: [null, { text: null }] } })))).toMatchObject({ seller: "公司" })
})
it("leaves out what has no seller in this store and money", () => {
  const sellers = { sc_1: { ghs: { company_name: "Ghana Co" } }, sc_2: { usd: { company_name: "Other" } } }
  expect(goodOf(s, "ghs", product([kind("a", 5, 1)], { metadata: { cetech_sellers: sellers } }))?.seller).toBe("Ghana Co")
  expect(goodOf(s, "usd", product([kind("a", 5, 1)], { metadata: { cetech_sellers: sellers } }))).toBeNull()
})
it("says in which money each open country pays, and never mixes two regions with one money", () => {
  const region = (id: string, currency_code: string, ...countries: string[]) => ({ id, currency_code, countries: countries.map((iso_2) => ({ iso_2 })) }) as Region
  const { sold, regions } = pricedIn(s, [region("r1", "eur", "de"), region("r2", "eur", "it", "es", "fr"), region("r3", "usd", "us"), region("r4", "ghs", "gh")])
  const of = (c: string) => sold.find((x) => x.country === c)?.currency
  expect([of("gh"), of("us"), of("ng"), of("it"), of("de"), of("fr")]).toEqual(["ghs", "usd", "usd", "eur", undefined, undefined])
  expect(regions.map((r) => r.id).sort()).toEqual(["r2", "r3", "r4"])
})
it("takes in only stores that take part, and counts the search with the shop's own", () => {
  const of = (more: object) => takesPart({ ...s, ...more } as Storefront)
  expect([of({}), of({ access: {} }), of({ access: { found: true } }), of({ access: { showsOthers: true } }), of({ access: { found: true }, closed: true }), of({ access: { found: true }, preview: true })]).toEqual([false, false, true, true, false, false])
  expect(costly("/s/one/gh/en/shops/search", new URLSearchParams("q=drill"))).toBe("search"); expect(costly("/s/one/gh/en/shops/search", new URLSearchParams())).toBeNull()
})
it("knows a seller by its place, by its company, or as the shop's own", async () => {
  const place = "plc_00000000-0000-4000-8000-000000000001", of = (metadata: object) => sellerKey(s, "ghs", { metadata } as Product)
  expect([of({ core: { place }, company_name: "Seller Ltd" }), of({ company_name: "Seller Ltd" }), of({ company_name: "Seller Ltd", company: "SL" }), of({}), of({ core: "odd" })])
    .toEqual([{ by: "place", is: place }, { by: "company", is: "Seller Ltd" }, { by: "company", is: "SL" }, undefined, undefined])
  expect(good.parse(goodOf(s, "ghs", product([kind("a", 5, 1)], { metadata: { core: { place } } }))).place).toBe(place)
  // Somebody wrote nonsense there: the product is found all the same.
  expect(good.parse(goodOf(s, "ghs", product([kind("a", 5, 1)], { metadata: { core: { place: "x" } } }))).place).toBeUndefined()
  // A shop with one seller asks nobody and says nothing.
  const asked = vi.spyOn(globalThis, "fetch")
  expect([severalSellers(s), await sellerOf(s, "ghs", product([], { metadata: { core: { place } } }))]).toEqual([false, null]); expect(asked).not.toHaveBeenCalled()
})
