import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import type { Product } from "@/lib/medusa"
import { place } from "@/lib/page"
import { llmsTxt, readSitemapName, robotsTxt, sitemap, sitemapNames } from "@/seo/files"
import { chooseMeta, countryMeta, homeMeta, listingMeta, productMeta, searchMeta, writtenMeta } from "@/seo/metadata"
import { ProductData } from "@/seo/structured"
import { clip, plain, productWords } from "@/seo/words"
import { mayCrawl, ofType, read } from "../../scripts/seo-audit"
import { match, readCsv, slug, writeCsv } from "../../scripts/redirect-map"

const [north, south] = parseStorefronts(JSON.parse(readFileSync("config/test.json", "utf8"))) as [ReturnType<typeof parseStorefronts>[0], ReturnType<typeof parseStorefronts>[0]]
const base = "http://company.localhost:4000/shop"
const gh = place(north, "gh", "en"), togo = place(north, "tg", "fr"), us = place(north, "us", "en")
const price = (n: number) => ({ calculated_amount: n, currency_code: "ghs" })
const variant = (id: string, more = {}) => ({ id, title: id.toUpperCase(), sku: `S-${id}`, manage_inventory: false, allow_backorder: false, calculated_price: price(5), ...more })
const paint = { id: "p1", title: "Paint", handle: "paint", description: "<p>Good &amp; <b>str</b>ong</p><p>paint</p>", thumbnail: "https://files.test/a.jpg", images: [], metadata: { cetech_brand: "Shield", company_name: "Seller" }, variants: [variant("a")] } as unknown as Product
const inFrench = (kind: string, title: string, more = {}) => ({ kind, country: kind === "country" ? "TG" : undefined, locale: "fr", text: { title, long_description: "Une bonne peinture" }, ...more })
const translated = { ...paint, metadata: { ...paint.metadata, cetech_local_texts: [inFrench("everywhere", "Peinture"), inFrench("country", "Peinture Togo"), inFrench("city", "Peinture Lomé", { country: "TG" })] } } as Product
const data = (p: Product, canPay = true) => read(`<head></head>${renderToStaticMarkup(ProductData({ where: gh, product: p, canPay }) ?? <></>)}`).data

describe("words", () => {
  it("turns catalogue HTML into text", () => expect(plain("<style>x</style><p>Good &amp; <b>str</b>ong</p><p>5&#8211;6&nbsp;&#x20AC;</p><!-- no -->")).toBe("Good & strong 5–6 €"))
  it("cuts at a word", () => { expect(clip("one two, three", 10)).toBe("one two…"); expect(clip("short", 10)).toBe("short"); expect(clip("a".repeat(30), 10).length).toBeLessThanOrEqual(10) })
  it("uses the country's approved words, then the ones for everywhere, and never a city's", () => {
    expect(productWords(translated, "tg", "fr").title).toBe("Peinture Togo")
    expect(productWords(translated, "ci", "fr").title).toBe("Peinture")
    expect(productWords(translated, "tg", "en").title).toBe("Paint")
  })
  it("uses the product's approved search words, after the country's own", () => {
    const search = { "en-GH": { title: "Paint, 4 litres", description: null }, "en-TG": { title: "Paint in Togo", description: "Paint sent to Togo." }, "fr-TG": { title: " " } }
    const own = { ...paint, metadata: { ...paint.metadata, cetech_search: search } } as Product
    expect(productWords(own, "gh", "en")).toMatchObject({ title: "Paint", seoTitle: "Paint, 4 litres", metaDescription: "Paint sent to Togo." })
    expect(productWords(own, "tg", "en").seoTitle).toBe("Paint in Togo")
    expect(productWords(own, "ci", "en").seoTitle).toBe("Paint, 4 litres")
    expect(productWords(own, "tg", "fr").seoTitle).toBeUndefined()
    const local = { ...own, metadata: { ...own.metadata, cetech_local_texts: [{ kind: "country", country: "GH", locale: "en", text: { seo_title: "Paint in Accra" } }] } } as Product
    expect(productWords(local, "gh", "en").seoTitle).toBe("Paint in Accra")
    expect(productMeta(gh, own)).toMatchObject({ title: expect.stringContaining("Paint, 4 litres"), openGraph: { title: expect.not.stringContaining("4 litres") } })
  })
  it("ignores fields of the wrong shape", () => {
    for (const wrong of ["x", [], null, { "en-GH": null }, { "en-GH": "x" }]) expect(productWords({ ...paint, metadata: { cetech_search: wrong } } as Product, "gh", "en")).toMatchObject({ title: "Paint", seoTitle: undefined, metaDescription: undefined })
    expect(productWords({ ...paint, metadata: { cetech_local_texts: "x" } }, "tg", "fr").title).toBe("Paint")
  })
})

describe("what a page says about itself", () => {
  it("gives a product its own address and only the versions whose words exist", () => {
    expect(productMeta(gh, paint).alternates).toEqual({ canonical: `${base}/gh/en/products/paint`, languages: { "en-GH": `${base}/gh/en/products/paint`, "en-TG": `${base}/tg/en/products/paint` } })
    expect(productMeta(gh, translated).alternates?.languages).toHaveProperty("fr-TG", `${base}/tg/fr/products/paint`)
  })
  it("points a page without words in its language to the one it was written in", () => {
    expect(productMeta(togo, paint).alternates).toEqual({ canonical: `${base}/tg/en/products/paint` })
    expect(productMeta(togo, translated)).toMatchObject({ title: "Peinture Togo", alternates: { canonical: `${base}/tg/fr/products/paint` } })
  })
  it("never sends a country to a language it doesn't have", () => {
    const only = { ...north, countryLanguages: { tg: ["fr" as const] } }
    expect(productMeta(place(only, "tg", "fr"), paint).alternates?.canonical).toBe(`${base}/tg/fr/products/paint`)
  })
  it("closes a country that isn't open to search, on every kind of page", () => {
    for (const m of [countryMeta(us), homeMeta(us), listingMeta(us, { tail: "/categories/x", title: "X" }), searchMeta(us, "x"), productMeta(us, paint)]) {
      expect(m.robots).toEqual({ index: false, follow: false }); expect(m.alternates?.languages).toBeUndefined()
    }
  })
  it("lets a numbered page stand alone, and not a filtered one", () => {
    const list = { tail: "/categories/paint", title: "Paint" }
    expect(listingMeta(gh, { ...list, page: 2 })).toMatchObject({ title: "Paint, page 2", alternates: { canonical: `${base}/gh/en/categories/paint?page=2` } })
    expect(listingMeta(gh, { ...list, filtered: true }).robots).toEqual({ index: false, follow: true })
    expect(searchMeta(gh, "x").robots).toEqual({ index: false, follow: true })
  })
  it("offers a page the staff wrote only in the languages it is written in", () => {
    const words = { tail: "/pages/returns", title: "Returns", description: "Bring it back." }
    expect(writtenMeta(gh, { ...words, languages: ["en"] })).toMatchObject({ description: "Bring it back. Returns: information for customers of North Tools Ghana.", alternates: { languages: { "en-GH": `${base}/gh/en/pages/returns`, "en-TG": `${base}/tg/en/pages/returns` } } })
    expect(writtenMeta(togo, { ...words, languages: ["en"] }).alternates).toEqual({ canonical: `${base}/tg/en/pages/returns` })
    // Written only in French, in a shop whose main language is English.
    expect(writtenMeta(place(north, "tg", "en"), { ...words, languages: ["fr"] }).alternates).toEqual({ canonical: `${base}/tg/fr/pages/returns` })
    expect(writtenMeta(gh, { ...words, languages: ["fr"] }).alternates).toEqual({ canonical: `${base}/gh/en/pages/returns` })
  })
  it("offers the chooser to everybody no version fits", () => {
    expect(homeMeta(gh).alternates?.languages).toHaveProperty("x-default", base)
    expect(chooseMeta(north, "x").alternates?.canonical).toBe(base)
    expect(chooseMeta(south, "x").robots).toMatchObject({ index: false })
  })
})

describe("structured data", () => {
  it("says a single product with its brand, price, stock and seller", () =>
    expect(data(paint)[0]).toMatchObject({ "@type": "Product", name: "Paint", sku: "S-a", description: "Good & strong paint", image: ["https://files.test/a.jpg"], brand: { name: "Shield" }, offers: { price: 5, priceCurrency: "GHS", availability: "https://schema.org/InStock", seller: { name: "Seller" } } }))
  it("groups variants, each with its own address, and leaves out one without a price", () => {
    const options = [{ value: "Red", option_id: "o1" }, { value: "4", option_id: "o2" }]
    const group = data({ ...paint, options: [{ id: "o1", title: "Colour" }, { id: "o2", title: "Litres" }], variants: [variant("a", { options }), variant("b", { calculated_price: undefined }), variant("c")] } as Product)[0] as any
    expect(group).toMatchObject({ "@type": "ProductGroup", productGroupID: "p1", variesBy: ["https://schema.org/color"] })
    expect(group.hasVariant.map((v: any) => v.offers.url)).toEqual([`${base}/gh/en/products/paint?v=a`, `${base}/gh/en/products/paint?v=c`])
    expect(group.hasVariant[0]).toMatchObject({ color: "Red" }); expect(group.hasVariant[0]).not.toHaveProperty("Litres")
  })
  it("claims no stock where nobody can buy, and nothing at all without a price", () => {
    expect(ofType(data(paint, false), "Offer")[0]).not.toHaveProperty("availability")
    expect(data({ ...paint, variants: [variant("a", { calculated_price: price(0) })] } as Product)).toEqual([])
  })
  it("can't be broken out of", () => expect(renderToStaticMarkup(ProductData({ where: gh, product: { ...paint, title: "</script><script>x" } })!)).not.toContain("</script><script>"))
})

describe("files for crawlers", () => {
  it("lets every crawler read pages, pictures of them and numbered lists, but no filter, sort or search", () => {
    const txt = robotsTxt(north), may = (path: string) => mayCrawl(txt, "Googlebot", base + path)
    for (const p of ["", "/gh/en", "/gh/en/products/paint?v=a", "/gh/en/categories/paint?page=2", "/gh/en/products/q-tip", "/gh/en?utm_source=x", "/gh/en/products/paint?srsltid=x"]) expect(may(p), p).toBe(true)
    for (const p of ["/gh/en?q=paint", "/gh/en/search?q=a", "/gh/en/categories/paint?page=2&sort=name", "/gh/en/categories/paint?brand=x", "/gh/en/products?s.Finish=Matt", "/gh/en/products?page=2&s.Finish=Matt"]) expect(may(p), p).toBe(false)
  })
  it("splits the sitemap by version and size, and reads only its own names", () => {
    expect(sitemapNames(north, 1001)).toEqual(["gh-en-1.xml", "gh-en-2.xml", "tg-fr-1.xml", "tg-fr-2.xml", "tg-en-1.xml", "tg-en-2.xml"])
    expect(readSitemapName(north, "tg-fr-2.xml")).toEqual({ country: "tg", lang: "fr", part: 2 })
    for (const n of ["us-en-1.xml", "gh-fr-1.xml", "gh-en-0.xml", "gh-en-1", "../x"]) expect(readSitemapName(north, n)).toBeNull()
  })
  it("lists a product only in the languages it is written in", () => {
    const all = [{ ...paint, handle: "a&b", updated_at: "2026-12-24T00:00:00Z" }, { ...translated, updated_at: undefined }]
    expect(sitemap(north, { country: "tg", lang: "fr" }, all)).not.toContain("a%26b")
    const en = sitemap(north, { country: "gh", lang: "en" }, all, [""])
    expect(en).toContain(`<loc>${base}/gh/en</loc>`); expect(en).toContain(`<loc>${base}/gh/en/products/a%26b</loc><lastmod>2026-12-24T00:00:00.000Z</lastmod>`)
  })
  it("tells assistants only what the record says", () => {
    expect(llmsTxt(north)).toContain(`[Togo, French](${base}/tg/fr)`)
    expect(llmsTxt(south)).not.toContain("sitemap")
  })
})

describe("robots.txt rules", () => {
  const may = (txt: string, agent = "Googlebot", path = "/a/b?x=1") => mayCrawl(txt, agent, `https://a.test${path}`)
  it("follows the standard", () => {
    expect(may("User-agent: *\nDisallow:")).toBe(true)
    expect(may("User-agent: *\nDisallow: /a")).toBe(false)
    expect(may("User-agent: *\nDisallow: /a\nAllow: /a/b")).toBe(true)
    expect(may("User-agent: GPTBot\nUser-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow:")).toBe(false)
    expect(may("User-agent: Googlebot\nDisallow: /z\n\nUser-agent: *\nDisallow: /")).toBe(true)
    expect(may("User-agent: *\nDisallow: /a$")).toBe(true)
    expect(may("User-agent: *\nDisallow: /q\n\nUser-agent: *\nDisallow: /*?x=")).toBe(false)
  })
})

describe("the list of redirects", () => {
  const site = "https://a.test/shop/gh/en", old = (path: string, sku = "") => ({ address: `https://a.test/gh/buy/${path}/`, sku })
  it("writes a web path the way the PIM does", () => { expect(slug("felt_roll_-_Roofing%20F%C3%A9lt")).toBe("felt-roll-roofing-felt") })
  it("matches by SKU, then by address, and leaves the rest to a person", () => {
    const { moves, left } = match([old("x", "1"), old("felt_roll"), old("gone", "9"), old("two", "5"), old("twin-a"), old("twin_a"), { address: "", sku: "7" }],
      [{ handle: "paint", skus: ["1"] }, { handle: "felt-roll", skus: [] }, { handle: "m", skus: ["5"] }, { handle: "n", skus: ["5"] }, { handle: "twin-a", skus: [] }], site)
    expect(moves).toEqual([{ from: "/gh/buy/x/", to: `${site}/products/paint`, by: "SKU" }, { from: "/gh/buy/felt_roll/", to: `${site}/products/felt-roll`, by: "address" }])
    expect(left).toHaveLength(5)
  })
  it("reads what it writes", () => expect(readCsv("\uFEFF" + writeCsv([["a", "b"], ['x,"y"', "1\n2"]]))).toEqual([{ a: 'x,"y"', b: "1\n2" }]))
})
