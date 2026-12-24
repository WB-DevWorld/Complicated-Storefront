// The built app read the way a search engine reads it. Build first, as for tests/web.
import { afterAll, beforeAll, expect, it } from "vitest"
import { audit, ofType, read } from "../../scripts/seo-audit"
import { APP, site, someArticles, startShop, visitor } from "../web/start"

const base = `${site}/shop`
let shop: Awaited<ReturnType<typeof startShop>>
const get = async (url: string) => visitor()(url.slice(site.length) || "/")
const page = async (path: string) => read((await get(base + path)).body)

const price = (n: number) => ({ calculated_amount: n, currency_code: "ghs" })
const variant = (id: string, title: string, n: number, more = {}) => ({ id, title, sku: id, manage_inventory: false, allow_backorder: false, calculated_price: price(n), prices: [], ...more })
const thing = (i: number, more = {}) => ({ id: `prod_x${i}`, title: `Thing ${i}`, handle: `thing-${i}`, description: `<p>Thing number ${i}, for a test of long lists.</p>`, thumbnail: null, images: [], metadata: {}, updated_at: "2026-12-24T00:00:00Z", variants: [variant(`x${i}`, "One", i)], ...more })

// Ace, written in two ways, has four products, three of them hammers. Bolt has too few for a page in search.
const MADE = ["Ace", "Ace", "Ace", "Bolt", "ACE", "Bolt"]

beforeAll(async () => {
  shop = await startShop({ content: await someArticles() })
  shop.back.state.more = [
    thing(1, { options: [{ id: "opt", title: "Colour" }], variants: [variant("red", "Red", 5, { options: [{ value: "Red", option_id: "opt" }] }), variant("blue", "Blue", 6, { options: [{ value: "Blue", option_id: "opt" }] })] }),
    thing(2, { metadata: { cetech_local_texts: [{ kind: "everywhere", locale: "fr", text: { title: "Chose 2", long_description: "Une chose pour un essai de longues listes." } }] } }),
    thing(3, { categories: [{ id: "c2" }], collection_id: "k1" }),
    ...Array.from({ length: 57 }, (_, i) => thing(i + 4, { categories: i < 4 ? [{ id: "c2", handle: "hammers" }] : [], metadata: i in MADE ? { cetech_brand: MADE[i] } : {} })),
    // Ten tins in two sizes, for the price lists.
    ...Array.from({ length: 10 }, (_, i) => thing(i + 101, { title: `Tin ${i}`, handle: `tin-${i}`, categories: [{ id: "c4", handle: "paint" }], variants: [variant(`s${i}`, "4L", 40 + i), variant(`b${i}`, "20 Litres", 150 - i)] })),
  ]
  shop.back.state.categories = [
    { id: "c4", name: "Paint", handle: "paint", parent_category_id: null },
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
  // of the three a home page, all products, all categories and all brands. Two categories, a collection, a brand and
  // that brand's hammers, in English only. Paint with its price list and one for each size, in English only, and all price lists in each. Three articles and their list in English twice, one and the list in French.
  expect(result).toMatchObject({ sitemaps: 3, listed: 186, read: 186 })
  // Advice for people, which fails nothing: the pretend products have no pictures.
  expect(result.weak["Product without a picture"]!.length).toBeGreaterThan(100)
  expect(result.weak["Page no other page links to"]).toBeUndefined()
  expect(result.weak["Link that goes round by a redirect"]).toBeUndefined()
})

it("offers an article only once its day has come, in the languages it is written in", async () => {
  const map = async (v: string) => (await get(`${base}/sitemaps/${v}-1.xml`)).body
  expect(await map("gh-en")).toContain("/gh/en/articles/choose-a-brush</loc><lastmod>2026-04-05"); expect(await map("gh-en")).not.toContain("not-yet"); expect(await map("tg-fr")).not.toContain("store-paint")
  expect((await get(`${base}/gh/en/articles/not-yet`)).status).toBe(404)
  const own = await page("/gh/en/articles/choose-a-brush"), [post] = ofType(own.data, "BlogPosting")
  expect(post).toMatchObject({ headline: own.h1[0], datePublished: "2026-03-02T09:00:00.000Z", dateModified: "2026-04-05T09:00:00.000Z", author: { "@type": "Person", name: "A. Writer" }, publisher: { name: "North Tools" } })
  expect((await get(post!.image[0])).status).toBe(200)
  expect([...own.versions.keys()].sort()).toEqual(["en-GH", "en-TG", "fr-TG"])
  expect((await page("/tg/fr/articles/store-paint")).canonicals).toEqual([`${base}/tg/en/articles/store-paint`])
  expect(ofType((await page("/gh/en/articles/store-paint")).data, "BlogPosting")[0]!.author["@type"]).toBe("Organization")
})

it("has real 404s, so there are no endless pages", async () => {
  for (const path of ["/gh/en/products/none", "/gh/en?page=2", "/gh/en/products?page=4", "/gh/en/products?page=9999", "/gh/en/categories/none", "/gh/en/collections/none", "/gh/en/none", "/gh/en/articles/none", "/gh/en/articles?page=2", "/sitemaps/us-en-1.xml", "/sitemaps/gh-en-2.xml"]) expect((await get(base + path)).status, path).toBe(404)
  expect((await get(`${base}/gh/en/products?page=3`)).status).toBe(200)
})

it("lets no CDN keep a 'not found' for an address that looks like a file", async () => {
  // Cloudflare keeps such answers by the ending when nothing forbids it, so a shop opened a minute later seemed broken.
  const elsewhere = await visitor()("/no-such-shop/sw.js", undefined, { host: "north-host.localhost:3100", port: APP })
  for (const r of [elsewhere, await get(`${base}/icons/none.png`)]) { expect(r.status).toBe(404); expect(r.headers["cache-control"]).toBe("no-store") }
})

it("keeps a category or a collection with no product out of search, and still shows it", async () => {
  const map = (await get(`${base}/sitemaps/gh-en-1.xml`)).body
  expect(map).toContain("/gh/en/categories/tools<"); expect(map).not.toContain("empty-shelf"); expect(map).not.toContain("/collections/old")
  for (const path of ["/gh/en/categories/empty-shelf", "/gh/en/collections/old"]) expect((await page(path)).robots, path).toBe("noindex, follow")
})

it("gives a brand its page, and one in a category where it isn't a copy of another page", async () => {
  const brand = await page("/gh/en/brands/ace")
  const made = await page("/gh/en/products/thing-8")
  expect(made.anchors.map((a) => a.href)).toEqual(expect.arrayContaining(["/shop/gh/en/brands/ace"]))
  expect(ofType((await page("/gh/en/products/thing-4")).data, "Product")[0]!.category).toBe("Tools > Hammers")
  expect([brand.h1, brand.titles, brand.canonicals]).toEqual([["Ace"], ["Ace prices in Ghana | North Tools"], [`${base}/gh/en/brands/ace`]])
  expect(brand.text).toContain("4 products from GH₵4.00 to GH₵8.00. 4 in stock now.")
  expect(brand.anchors.map((a) => a.href)).toContain("/shop/gh/en/categories/hammers/ace")
  const both = await page("/gh/en/categories/hammers/ace")
  expect(both.h1).toEqual(["Ace Hammers"]); expect(ofType(both.data, "ListItem").filter((x) => /products/.test(x.url ?? ""))).toHaveLength(3)
  expect((await page("/gh/en/categories/hammers")).anchors.map((a) => a.href)).toContain("/shop/gh/en/categories/hammers/ace")
  // Too few products: open to people, closed to search. The same hammers under "Tools", or a brand nobody has: no page.
  expect((await page("/gh/en/brands/bolt")).robots).toBe("noindex, follow")
  for (const path of ["/gh/en/categories/tools/ace", "/gh/en/categories/hammers/bolt", "/gh/en/brands/none", "/gh/en/brands/ace?page=2"]) expect((await get(base + path)).status, path).toBe(404)
  const map = (await get(`${base}/sitemaps/gh-en-1.xml`)).body
  expect(map).toContain("/gh/en/brands/ace<"); expect(map).not.toContain("bolt"); expect(map).not.toContain("tools/ace")
})

it("lists today's prices by category and size, the same as on each product's page", async () => {
  const list = await page("/gh/en/prices/paint/20-l"), body = (await get(`${base}/gh/en/prices/paint/20-l`)).body
  expect([list.h1, list.titles]).toEqual([["Paint 20 L price list"], ["Paint 20 L price list in Ghana | North Tools"]])
  expect(list.text).toContain("10 products from GH₵141.00 to GH₵150.00."); expect(list.text).toContain(`Prices read from the shop on ${new Date().toLocaleDateString("en-GH", { dateStyle: "long", timeZone: "UTC" })}`)
  const rows = [...body.matchAll(/<tr><td><a href="([^"]+)">[^<]+<\/a><br\/><small class="soft">(?:<!-- -->)?([^<]+?) · (?:<!-- -->)?[^<]+<\/small><\/td><td>([^<]+)<\/td><\/tr>/g)]
  expect(rows).toHaveLength(10)
  for (const [, to, size, cost] of rows) { expect(size).toBe("20 Litres"); expect((await get(site + to!)).body).toContain(`<span class="price">${cost}</span>`) }
  expect((await page("/gh/en/categories/paint")).titles).toEqual(["Buy Paint in Ghana | North Tools"])
  expect((await page("/gh/en/categories/paint")).anchors.map((a) => a.href)).toContain("/shop/gh/en/prices/paint")
  // Five hammers are too few, nobody has these sizes, and a closed country stays out of search.
  for (const path of ["/gh/en/prices/hammers", "/gh/en/prices/paint/5-l", "/gh/en/prices/none", "/gh/en/prices/brands/ace", "/gh/en/prices/brands"]) expect((await get(base + path)).status, path).toBe(404)
  expect((await page("/us/en/prices/paint")).robots).toBe("noindex, nofollow")
  expect((await page("/tg/fr/prices/paint")).canonicals).toEqual([`${base}/tg/en/prices/paint`])
  const map = (await get(`${base}/sitemaps/gh-en-1.xml`)).body
  for (const x of ["prices", "prices/paint", "prices/paint/4-l", "prices/paint/20-l"]) expect(map).toContain(`/gh/en/${x}<`)
  expect(map).not.toContain("prices/hammers")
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
