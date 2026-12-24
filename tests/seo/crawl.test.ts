// The built app read the way a search engine reads it. Build first, as for tests/web.
import { afterAll, beforeAll, expect, it } from "vitest"
import { audit, ofType, read } from "../../scripts/seo-audit"
import { APP, site, startShop, visitor } from "../web/start"

const base = `${site}/shop`
let shop: Awaited<ReturnType<typeof startShop>>
const get = async (url: string) => visitor()(url.slice(site.length) || "/")
const page = async (path: string) => read((await get(base + path)).body)

const price = (n: number) => ({ calculated_amount: n, currency_code: "ghs" })
const variant = (id: string, title: string, n: number, more = {}) => ({ id, title, sku: id, manage_inventory: false, allow_backorder: false, calculated_price: price(n), prices: [], ...more })
const thing = (i: number, more = {}) => ({ id: `prod_x${i}`, title: `Thing ${i}`, handle: `thing-${i}`, description: `<p>Thing number ${i}, for a test of long lists.</p>`, thumbnail: null, images: [], metadata: {}, updated_at: "2026-12-24T00:00:00Z", variants: [variant(`x${i}`, "One", i)], ...more })

beforeAll(async () => {
  shop = await startShop()
  shop.back.state.more = [
    thing(1, { options: [{ id: "opt", title: "Colour" }], variants: [variant("red", "Red", 5, { options: [{ value: "Red", option_id: "opt" }] }), variant("blue", "Blue", 6, { options: [{ value: "Blue", option_id: "opt" }] })] }),
    thing(2, { metadata: { cetech_local_texts: [{ kind: "everywhere", locale: "fr", text: { title: "Chose 2", long_description: "Une chose pour un essai de longues listes." } }] } }),
    thing(3, { categories: [{ id: "c2" }], collection_id: "k1" }),
    ...Array.from({ length: 57 }, (_, i) => thing(i + 4)),
  ]
  shop.back.state.categories = [
    { id: "c1", name: "Tools", handle: "tools", description: "<p>Every tool we sell.</p>", parent_category_id: null },
    { id: "c2", name: "Hammers", handle: "hammers", parent_category_id: "c1" }, { id: "c3", name: "Empty shelf", handle: "empty-shelf", parent_category_id: null },
  ]
  shop.back.state.collections = [{ id: "k1", title: "New", handle: "new" }, { id: "k2", title: "Old", handle: "old" }]
})
afterAll(() => shop?.stop())

it("finds nothing wrong in the whole shop", async () => {
  const result = await audit(base, get, 1000)
  expect(result.wrong).toEqual([])
  // Two English versions with 61 products, one French version with the one product written in French, and for each
  // of the three a home page, all products and all categories. Two categories and a collection, in English only.
  expect(result).toMatchObject({ sitemaps: 3, listed: 138, read: 138 })
})

it("has real 404s, so there are no endless pages", async () => {
  for (const path of ["/gh/en/products/none", "/gh/en?page=2", "/gh/en/products?page=4", "/gh/en/products?page=9999", "/gh/en/categories/none", "/gh/en/collections/none", "/gh/en/none", "/sitemaps/us-en-1.xml", "/sitemaps/gh-en-2.xml"]) expect((await get(base + path)).status, path).toBe(404)
  expect((await get(`${base}/gh/en/products?page=3`)).status).toBe(200)
})

it("keeps a category or a collection with no product out of search, and still shows it", async () => {
  const map = (await get(`${base}/sitemaps/gh-en-1.xml`)).body
  expect(map).toContain("/gh/en/categories/tools<"); expect(map).not.toContain("empty-shelf"); expect(map).not.toContain("/collections/old")
  for (const path of ["/gh/en/categories/empty-shelf", "/gh/en/collections/old"]) expect((await page(path)).robots, path).toBe("noindex, follow")
})

it("keeps tracking parameters and chosen variants out of the address search engines keep", async () => {
  for (const extra of ["?v=blue", "?utm_source=x&srsltid=y", "?error=stock"]) expect((await page(`/gh/en/products/thing-1${extra}`)).canonicals).toEqual([`${base}/gh/en/products/thing-1`])
})

it("sells each colour at its own address in the product data", async () => {
  const [group] = ofType((await page("/gh/en/products/thing-1")).data, "ProductGroup")
  expect(group!.hasVariant.map((v: any) => [v.color, v.offers.price, v.offers.url])).toEqual([["Red", 5, `${base}/gh/en/products/thing-1?v=red`], ["Blue", 6, `${base}/gh/en/products/thing-1?v=blue`]])
})

it("shows a product's French words on its French page, and points to English when there are none", async () => {
  const french = await page("/tg/fr/products/thing-2")
  expect(french.h1).toEqual(["Chose 2"]); expect(french.canonicals).toEqual([`${base}/tg/fr/products/thing-2`])
  expect((await page("/tg/fr/products/thing-3")).canonicals).toEqual([`${base}/tg/en/products/thing-3`])
})

it("keeps closed countries, search results and personal pages out of search", async () => {
  expect((await page("/us/en/products/thing-1")).robots).toBe("noindex, nofollow")
  expect((await page("/gh/en/search?q=thing")).robots).toBe("noindex, follow")
  for (const path of ["/gh/en/basket", "/gh/en/waiting", "/payment/checking"]) expect((await page(path)).robots, path).toMatch(/noindex/)
  const closed = (await page("")).anchors.filter((a) => /\/us\//.test(a.href ?? ""))
  expect(closed.length).toBeGreaterThan(0); for (const a of closed) expect(a.rel).toBe("nofollow")
})

it("moves the hosting address to the public one for good, and never names it on a page", async () => {
  const moved = await visitor()("/shop/gh/en", undefined, { port: APP, host: "north-host.localhost:3100" })
  expect([moved.status, moved.to]).toEqual([308, `${base}/gh/en`])
  const { anchors, canonicals, versions, data } = await page("/gh/en/products/paint")
  expect(JSON.stringify([anchors, canonicals, [...versions], data])).not.toContain("north-host")
})

it("serves the crawler files", async () => {
  expect((await get(`${base}/robots.txt`)).body).toContain(`Sitemap: ${base}/sitemap.xml`)
  expect((await get(`${base}/llms.txt`)).body).toContain(`${base}/gh/en`)
})

it("asks a crawler to come back when Medusa is down, instead of saying that pages are gone", async () => {
  shop.back.state.down = true
  try {
    for (const path of ["/sitemap.xml", "/sitemaps/gh-en-1.xml"]) expect((await get(base + path)).status, path).toBe(503)
    expect((await get(`${base}/gh/en/products/paint`)).status).toBeGreaterThanOrEqual(500)
  } finally { shop.back.state.down = false }
})
