import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { parseStorefronts, type Storefront } from "@/lib/config"
import { ownWords, type Product } from "@/lib/medusa"
import { place } from "@/lib/page"
import { llmsTxt, readSitemapName, robotsTxt, sitemap, sitemapNames } from "@/seo/files"
import { chooseMeta, countryMeta, homeMeta, listingMeta, productMeta, searchMeta, writtenMeta } from "@/seo/metadata"
import { brandHandle, brandsIn, type Entry } from "@/lib/catalogue"
import { weakWords } from "@/seo/advice"
import { priceListsIn } from "@/lib/price-lists"
import { measures, sizesOf } from "@/lib/sizes"
import { factsText, listWords } from "@/seo/lists"
import { gtinOf, ProductData, ShopData } from "@/seo/structured"
import { clip, plain, productWords } from "@/seo/words"
import { mayCrawl, ofType, read } from "../../scripts/seo-audit"
import { changed, tell } from "../../scripts/index-now"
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
  it("keeps raised figures apart in plain text", () => expect(plain("10<sup>6</sup> m<sup>-2</sup>, CO<sub>2</sub>, 4<sup>th</sup>")).toBe("10⁶ m⁻², CO₂, 4th"))
  it("turns catalogue HTML into text", () => expect(plain("<style>x</style><p>Good &amp; <b>str</b>ong</p><p>5&#8211;6&nbsp;&#x20AC;</p><!-- no -->")).toBe("Good & strong. 5–6 €"))
  it("ends each line of a list like a sentence, without a second full stop", () => {
    expect(plain("<p>For indoor rooms.</p><ul>\n<li><p>6 W, 540 lumens</p></li>\n<li>Pin base (B22)</li><li>white light</li></ul>")).toBe("For indoor rooms. 6 W, 540 lumens. Pin base (B22), white light")
    expect(plain("<h2>Sizes:</h2>5<br>6<br/>7<p></p>")).toBe("Sizes: 5. 6. 7"); expect(plain("one line<br>goes on")).toBe("one line goes on")
  })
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
  it("never uses the words another shop has for the same product", () => {
    const words = (title: string, more = {}) => ({ kind: "everywhere", locale: "en", text: { title }, ...more })
    const at = (...rows: unknown[]) => productWords(ownWords(north)({ ...paint, metadata: { ...paint.metadata, cetech_local_texts: rows } } as Product), "gh", "en").title
    expect(at(words("Theirs", { only_here: true, channels: ["sc_other"] }), words("Everybody's"))).toBe("Everybody's")
    expect(at(words("Ours", { only_here: true, channels: ["sc_other", "sc_north"] }), words("Everybody's"))).toBe("Ours")
    // ERPNext knows no shop for these words, so no shop shows them.
    expect(at(words("Nobody's", { only_here: true, channels: [] }))).toBe("Paint")
    // As it is sent today: one shop's words, without its channel.
    expect(at(words("Today's", { only_here: true }))).toBe("Today's")
    expect(at(null, "x", words("Good"))).toBe("Good")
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
    expect(productMeta(togo, translated)).toMatchObject({ title: { absolute: "Peinture Togo : prix, Togo | North Tools" }, alternates: { canonical: `${base}/tg/fr/products/paint` } })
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
    expect(chooseMeta(north, "x").description).toBeTruthy()
    const says = { ...gh, shop: { ...north, brand: { ...north.brand, tagline: { en: "Paint and tools." } } } }
    expect(homeMeta(says).description).toMatch(/^Paint and tools\. Shop online at /)
  })
})

describe("structured data", () => {
  it("says a single product with its brand, price, stock and seller", () =>
    expect(data(paint)[0]).toMatchObject({ "@type": "Product", name: "Paint", sku: "S-a", description: "Good & strong, paint", image: ["https://files.test/a.jpg"], brand: { name: "Shield" }, offers: { price: 5, priceCurrency: "GHS", availability: "https://schema.org/InStock", seller: { name: "Seller" } } }))
  it("groups variants, each with its own address, and leaves out one without a price", () => {
    const options = [{ value: "Red", option_id: "o1" }, { value: "4", option_id: "o2" }]
    const group = data({ ...paint, options: [{ id: "o1", title: "Colour" }, { id: "o2", title: "Litres" }], variants: [variant("a", { options }), variant("b", { calculated_price: undefined }), variant("c")] } as Product)[0] as any
    expect(group).toMatchObject({ "@type": "ProductGroup", productGroupID: "p1", variesBy: ["https://schema.org/color"] })
    expect(group.hasVariant.map((v: any) => v.offers.url)).toEqual([`${base}/gh/en/products/paint?v=a`, `${base}/gh/en/products/paint?v=c`])
    expect(group.hasVariant[0]).toMatchObject({ color: "Red" }); expect(group.hasVariant[0]).not.toHaveProperty("Litres")
  })
  it("says new, used or refurbished only when somebody said so", () => {
    const of = (value?: string) => (data({ ...paint, metadata: { ...paint.metadata, cetech_specifications: value ? [{ code: "condition", name: "Condition", value }] : [] } } as Product)[0] as any).offers.itemCondition
    expect([of("New"), of("Used"), of("Refurbished"), of()]).toEqual(["https://schema.org/NewCondition", "https://schema.org/UsedCondition", "https://schema.org/RefurbishedCondition", undefined])
  })
  it("claims no stock where nobody can buy, and nothing at all without a price", () => {
    expect(ofType(data(paint, false), "Offer")[0]).not.toHaveProperty("availability")
    expect(data({ ...paint, variants: [variant("a", { calculated_price: price(0) })] } as Product)).toEqual([])
  })
  it("names a seller's picture by the shop's own address", () => {
    vi.stubEnv("SESSION_SECRET", "test-only")
    const own = `own:///${"a".repeat(64)}/clay-pot.webp`, said = JSON.stringify(data({ ...paint, thumbnail: own, images: [{ url: own }] }))
    expect(said).toContain("/media/960/"); expect(said).not.toContain("own:"); expect(sitemap(gh.shop, { country: gh.country, lang: gh.lang }, [{ ...paint, thumbnail: own }])).not.toContain("own:"); vi.unstubAllEnvs()
  })
  it("can't be broken out of", () => expect(renderToStaticMarkup(ProductData({ where: gh, product: { ...paint, title: "</script><script>x" } })!)).not.toContain("</script><script>"))
})

describe("files for crawlers", () => {
  it("lets every crawler read pages, pictures of them and numbered lists, but no filter, sort or search", () => {
    const txt = robotsTxt(north), may = (path: string) => mayCrawl(txt, "Googlebot", base + path)
    for (const p of ["", "/gh/en", "/gh/en/products/paint?v=a", "/gh/en/categories/paint?page=2", "/gh/en/products/q-tip", "/gh/en?utm_source=x", "/gh/en/products/paint?srsltid=x"]) expect(may(p), p).toBe(true)
    for (const p of ["/gh/en?q=paint", "/gh/en/search?q=a", "/gh/en/categories/paint?page=2&sort=name", "/gh/en/categories/paint?brand=x", "/gh/en/products?sale=1", "/gh/en/products?show=12", "/gh/en/products?s.Finish=Matt", "/gh/en/products?page=2&s.Finish=Matt"]) expect(may(p), p).toBe(false)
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
    const page = { name: "returns", title: { en: "Returns" }, description: {}, body: { en: [] } }
    const with_ = (more: object) => llmsTxt({ ...north, content: { ...north.content, pages: [{ ...page, ...more }] } } as unknown as Storefront)
    expect(with_({})).toContain(`- [Returns](${base}/gh/en/pages/returns)`); expect(with_({ hidden: true })).not.toContain("/pages/")
    expect(llmsTxt(north)).toContain(`${base}/gh/en/products)`); expect(llmsTxt(north)).not.toContain("/categories")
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

describe("lists", () => {
  const entry = (id: string, brand: string | null, ...kinds: string[]) => ({ id, brand, categories: kinds }) as Entry
  const all = [{ id: "tools" }, { id: "drills", parent_category_id: "tools" }, { id: "saws", parent_category_id: "tools" }]
  it("writes a brand the same way in every address", () => {
    expect(["Black & Decker", "Stanley®", "Crème", "3M", "漢字"].map(brandHandle)).toEqual(["black-decker", "stanley", "creme", "3m", ""])
  })
  it("gives a brand in a category a page only when no other page shows the same products", () => {
    const list = [entry("1", "Ace", "drills"), entry("2", "Ace", "drills"), entry("3", "ACE", "drills"), entry("4", "Bolt", "drills"), entry("5", "Ace", "saws"), entry("6", "Cut", "saws"), entry("7", "Cut", "saws"), entry("8", "Cut", "saws"), entry("9", null)]
    const { brands, inCategory } = brandsIn(list, all)
    expect(brands.map((b) => [b.handle, b.name, b.names, b.count])).toEqual([["ace", "Ace", ["Ace", "ACE"], 4], ["bolt", "Bolt", ["Bolt"], 1], ["cut", "Cut", ["Cut"], 3]])
    // All of Cut is in saws, and all of Ace is in tools: the brand's own page shows those.
    expect([...inCategory].map(([id, b]) => [id, b.map((x) => [x.handle, x.count])])).toEqual([["drills", [["ace", 3]]]])
  })
  const facts = { count: 12, inStock: 9, price: { min: 5, max: 40 }, brands: ["Ace", "Bolt"] }
  it("says today's facts in the title, the description and on the page", () => {
    expect(factsText(facts, "ghs", "en")).toMatch(/^12 products from GH₵\s?5\.00 to GH₵\s?40\.00\. 9 in stock now\. Brands: Ace, Bolt\.$/)
    expect(factsText({ ...facts, count: 1 }, "ghs", "en")).toBeNull()
    const o = { tail: "/categories/paint", title: "Paint", facts: { ...facts, currency: "ghs" } }
    expect(listingMeta(gh, o)).toMatchObject({ title: { absolute: "Paint prices in Ghana | North Tools" }, description: expect.stringContaining("12 products from") })
    expect(listingMeta(gh, { ...o, page: 2 })).toMatchObject({ title: { absolute: "Paint prices in Ghana, page 2 | North Tools" }, description: expect.not.stringContaining("12 products") })
    expect(listingMeta(gh, { ...o, facts: { ...o.facts, price: null } }).title).toBe("Paint")
    expect(listingMeta(gh, { ...o, title: "A very long name of a category that would not fit in a result" }).title).toMatch(/^A very/)
    expect(listingMeta(gh, { ...o, title: "All products", translated: true }).title).toBe("All products")
    expect(productMeta(gh, { ...paint, title: "Hinges, 1 pair" }).title).toEqual({ absolute: "Hinges, 1 pair: price in Ghana | North Tools" })
  })
  it("lets staff write a list's words and take it out of search", () => {
    const record = JSON.parse(readFileSync("config/test.json", "utf8"))
    record[0].seo.lists = [{ kind: "category", handle: "paint", title: { en: "Paint for {country}" }, description: { en: "Every paint we sell, for walls, wood and metal, with delivery in {country}." } }, { kind: "brand", handle: "ace", hidden: true }]
    const w = place(parseStorefronts(record)[0]!, "gh", "en")
    expect(listingMeta(w, { tail: "/categories/paint", title: "Paint", own: listWords(w.shop, "category", "paint", "en") })).toMatchObject({ title: { absolute: "Paint for Ghana" }, description: "Every paint we sell, for walls, wood and metal, with delivery in Ghana.", robots: { index: true } })
    expect(listingMeta(w, { tail: "/brands/ace", title: "Ace", own: listWords(w.shop, "brand", "ace", "en") }).robots).toEqual({ index: false, follow: true })
    expect(listWords(w.shop, "category", "paint", "fr").title).toBeUndefined()
    record[0].seo.lists.push({ kind: "brand", handle: "ace" })
    expect(() => parseStorefronts(record)).toThrow("twice")
  })
  it("finds weak words without stopping anything", () => {
    const long = "x".repeat(200), fine = "Every paint we sell, for walls, wood and metal, with delivery in Ghana and prices for bulk."
    expect(weakWords({})).toEqual([])
    expect(weakWords({ seo: { home: { en: { title: long, description: "short" } }, lists: [
      { kind: "category", handle: "a", title: { en: "Paint for the whole house" }, description: { en: fine }, intro: { en: "Paint." } },
      { kind: "category", handle: "b", title: { en: "paint for  the whole house" }, description: { fr: fine } },
      { kind: "brand", handle: "c", title: { en: long }, hidden: true } ] }, content: { pages: [{ name: "returns", title: { en: "Returns" } }], articles: [{ name: "brushes", title: { en: "Brushes" } }, { name: "quiet", title: { en: "Quiet" }, hidden: true }] } }).map((w) => `${w.where} ${w.language} ${w.problem}`).sort())
      .toEqual(["article brushes en description_missing", "category a en intro_short", "category a en title_same", "category b en title_same", "home en description_short", "home en title_long", "page returns en description_missing"])
  })
})

describe("facts for shopping results", () => {
  it("passes on only a real maker's barcode", () => {
    const of = (more: object) => gtinOf({ sku: "S1", ...more })
    expect(of({ ean: "4006381333931" })).toBe("4006381333931"); expect(of({ upc: "036000291452" })).toBe("036000291452"); expect(of({ barcode: "96385074" })).toBe("96385074")
    // A wrong last digit, the shop's own number, a number for inside a shop, and words.
    for (const wrong of [{ ean: "4006381333930" }, { barcode: "4006381333931", sku: "4006381333931" }, { ean: "2000000000008" }, { barcode: "SHOP-12" }, {}]) expect(of(wrong), JSON.stringify(wrong)).toBeUndefined()
  })
  it("states the return rule only where it holds, and only when the shop has one", () => {
    const record = JSON.parse(readFileSync("config/test.json", "utf8"))
    record[0].seo.returns = { countries: ["gh"], days: 14, paidBy: "customer", how: ["store"] }
    const shop = parseStorefronts(record)[0]!, rule = (country: string, from = shop) => ofType(read(`<head></head>${renderToStaticMarkup(ShopData({ where: place(from, country, "en") }))}`).data, "MerchantReturnPolicy")
    expect(rule("gh")).toMatchObject([{ applicableCountry: "GH", merchantReturnDays: 14, returnMethod: ["https://schema.org/ReturnInStore"], returnFees: "https://schema.org/ReturnFeesCustomerResponsibility" }])
    expect(rule("tg")).toEqual([]); expect(rule("gh", north)).toEqual([])
  })
})

describe("news for search engines", () => {
  const map = `<urlset><url><loc>${base}/a&#38;b</loc><lastmod>2026-12-24T10:00:00.000Z</lastmod></url><url><loc>${base}/old</loc><lastmod>2026-12-20T10:00:00.000Z</lastmod></url><url><loc>${base}/undated</loc></url></urlset>`
  const since = Date.parse("2026-12-24T09:00:00Z")
  it("tells only what changed", async () => {
    expect(changed(map, since)).toEqual([`${base}/a&b`])
    const sent: any[] = [], answers: Record<string, string> = { [`${base}/indexnow.txt`]: "abcdef123456", [`${base}/sitemap.xml`]: `<sitemap><loc>${base}/sitemaps/1.xml</loc></sitemap>`, [`${base}/sitemaps/1.xml`]: map }
    const get = async (url: string, init?: RequestInit) => { if (init?.method) { sent.push(JSON.parse(String(init.body))); return new Response(null, { status: 202 }) } return new Response(answers[url] ?? "", { status: url in answers ? 200 : 404 }) }
    expect(await tell(base, since, true, get)).toEqual({ urls: [`${base}/a&b`], answers: [] }); expect(sent).toEqual([])
    expect((await tell(base, since, false, get)).answers).toEqual([202])
    expect(sent).toEqual([{ host: "company.localhost:4000", key: "abcdef123456", keyLocation: `${base}/indexnow.txt`, urlList: [`${base}/a&b`] }])
    delete answers[`${base}/sitemaps/1.xml`]
    await expect(tell(base, since, false, get)).rejects.toThrow("404")
  })
})

describe("price lists", () => {
  it("reads a size however it is spelled, and only one that stands alone", () => {
    for (const [text, size] of [["Azar paint 20 Litres", ["20 L"]], ["Paint 20L", ["20 L"]], ["Lever - 13 millimeters", ["13 mm"]], ["Drill 18V 2.0Ah", ["18 V", "2 Ah"]], ["1,500W heater", ["1500 W"]], ["0,5 L tin", ["0.5 L"]], ['4" brush', ["4 inch"]], ["5 kg", ["5 kg"]]] as const) expect(measures(text), text).toEqual(size)
    for (const text of ["Tile 600 x 600mm", "Lamp 220-240V", "1/2 inch elbow", 'Nails 1"–4"', "3M tape", "2 in 1", "P240 disc", "A53W", "NX-RF-90HU", "10 to 20 kg", "6 x 5L"]) expect(measures(text), text).toEqual([])
    expect(sizesOf({ title: "Paint 1L to order" }, { title: "Red / 4L" })).toEqual(["4 L"]); expect(sizesOf({ title: "Paint 4L" }, { title: "Red" })).toEqual(["4 L"])
  })
  const tree = [{ id: "a", name: "Home", handle: "home" }, { id: "b", name: "Paint", handle: "paint", parent_category_id: "a" }, { id: "c", name: "Tools", handle: "tools" }]
  const entry = (n: number, category: string, brand: string | null, kinds: [number, string[]][]) => ({ id: `e${n}`, title: `T${n}`, categories: [category], brand, kinds: kinds.map(([price, sizes], i) => ({ id: `e${n}v${i}`, price, sizes })) }) as unknown as Entry
  const paints = Array.from({ length: 12 }, (_, i) => entry(i, "b", i < 9 ? "Ace" : "Bolt", [[40 - i, ["4 L"]], [100 + i, ["20 L"]]]))
  const made = (list: Entry[]) => priceListsIn(list, tree, brandsIn(list, tree.map((c) => ({ id: c.id, parent_category_id: c.parent_category_id ?? null }))).brands)
  it("makes a list for a category, a brand and a size, and never two with the same prices", () => {
    const lists = made([...paints, ...Array.from({ length: 7 }, (_, i) => entry(50 + i, "c", null, [[i + 1, []]])), entry(70, "c", null, [])])
    // Home holds just the paint, all of Ace is paint, Bolt has three products, and one of the eight tools has no price.
    expect([...lists.values()].map((l) => [l.path, l.name, l.count])).toEqual([["paint", "Paint", 12], ["brands/ace", "Ace", 9], ["paint/4-l", "Paint 4 L", 12], ["paint/20-l", "Paint 20 L", 12]])
    expect(lists.get("paint/20-l")!.products[0]!.id).toBe("e0"); expect(lists.get("paint/4-l")!.products[0]!.id).toBe("e11")
  })
  it("gives the shopping page and the price list titles of their own", () => {
    const facts = { count: 12, inStock: 0, price: { min: 5 }, brands: [], currency: "ghs" }
    expect(listingMeta(gh, { tail: "/prices/paint", title: "Paint", facts, as: "prices" })).toMatchObject({ title: { absolute: "Paint price list in Ghana | North Tools" }, description: expect.stringMatching(/^Paint price list: 12 products from GH₵\s?5\.00\. Today's prices of Paint at/) })
    // Too long for the whole title, and still not the same as the shopping page's.
    expect(listingMeta(gh, { tail: "/prices/x", title: "Drill and screwdriver accessories for metal", facts, as: "prices" }).title).toBe("Drill and screwdriver accessories for metal price list")
    expect(listingMeta(gh, { tail: "/categories/paint", title: "Paint", facts, as: "shop" }).title).toEqual({ absolute: "Buy Paint in Ghana | North Tools" })
  })
})

describe("our own shops' records", () => {
  const read = (name: string) => parseStorefronts(JSON.parse(readFileSync(`config/${name}.json`, "utf8")))
  it("keeps every shop on the test server out of search", () => {
    for (const s of read("cetech-staging")) { expect(s.seo.indexedCountries, s.id).toEqual([]); expect(robotsTxt(s)).not.toContain("Sitemap") }
  })
  it("tells search engines the same return period as the page about returns", () => {
    for (const s of [...read("cetech"), ...read("cetech-staging")].filter((x) => x.seo.returns)) {
      const { days, page } = s.seo.returns!, own = s.content.pages.find((p) => p.name === page)
      expect(JSON.stringify(own?.body.en), s.id).toContain(`within ${days} days`)
    }
  })
})
