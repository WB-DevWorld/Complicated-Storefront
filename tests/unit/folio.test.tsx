import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { prerender } from "react-dom/static"
import { expect, it, vi } from "vitest"
import type { HomeFacts } from "@/commerce/home"
import { parseStorefronts } from "@/lib/config"
import type { Product } from "@/lib/medusa"
import { place } from "@/lib/page"
import { contentSettings, type Section } from "@/settings/content"

process.env.SESSION_SECRET = "test-only"
vi.mock("next/font/google", () => { const font = () => ({ variable: "f" }); return { Albert_Sans: font, Inter: font, Cabin: font, Figtree: font, IBM_Plex_Sans: font, Instrument_Sans: font, Mulish: font, Urbanist: font, Work_Sans: font } })
vi.mock("next/link", () => ({ default: ({ href, prefetch: _, ...rest }: { href: string; prefetch?: boolean }) => <a href={href} {...rest} />, useLinkStatus: () => ({ pending: false }) }))
vi.mock("@/themes/folio/card", () => ({ Covers: ({ list }: { list: Product[] }) => <ul>{list.map((p) => <li key={p.id}>{p.title}</li>)}</ul> }))
vi.mock("@/components/catalogue/product-card", () => ({ WaitingRail: () => null }))
const made = vi.hoisted(() => ({ products: [] as unknown[] }))
vi.mock("@/lib/catalogue", async (load) => ({ ...(await load<object>()), brands: async () => ({ brands: [{ name: "Row", handle: "row", names: ["Row"], count: 3 }], inCategory: new Map() }), listing: async () => made }))
vi.mock("next/navigation", () => ({ useRouter: () => ({}), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }))
vi.mock("@/lib/rates", () => ({ ratesFor: async () => null }))
const { FolioHome } = await import("@/themes/folio/home")
const { frameFacts } = await import("@/commerce/frame")
const { default: frame } = await import("@/themes/folio/frame")
const { valuesOf } = await import("@/themes/settings")
const { Maker, onePerson } = await import("@/themes/folio/maker")
const { Feedback } = await import("@/themes/folio/feedback")

const raw = JSON.parse(readFileSync("config/test.json", "utf8"))
const w = place(parseStorefronts(raw)[0]!, "gh", "en")
/** A part of what stands around every page, with the shop's own settings. */
function around(name: "Header" | "Footer" | "Closing", at: typeof w, categories: Parameters<typeof frameFacts>[1] = []) {
  const Part = frame[name]!
  return <Part facts={frameFacts(at, categories)} settings={valuesOf(frame.settings, at.shop.themeSettings.folio)} />
}
const book = (n: number, picture = true) => ({ id: `p${n}`, title: `Book ${n}`, handle: `book-${n}`, thumbnail: picture ? `http://127.0.0.1/${n}.jpg` : null, images: [], variants: [] }) as unknown as Product
const top = [{ id: "c1", name: "Fiction", handle: "fiction", parent_category_id: null, rank: 0, children: [] }] as unknown as HomeFacts["top"]
const several = (n: number) => Array.from({ length: n }, (_, i) => ({ ...top[0]!, id: `r${i}`, name: `Row ${i}`, handle: `r${i}` }))
/** The whole front page, with two products in the row of each category. */
async function front({ at = w, categories = top, newest = [], home = [], examples = new Map(), sells = true }: { at?: typeof w; categories?: HomeFacts["top"]; newest?: Product[]; home?: Section[]; examples?: Map<string, Product>; sells?: boolean }) {
  const here = { ...at, shop: { ...at.shop, content: { ...at.shop.content, home } } }
  const facts = { w: here, top: categories, all: categories, sets: [], canPay: true, region: sells ? { id: "r", currency_code: "ghs" } : null, selling: sells ? { w: here, currency: "ghs", rates: null } : null,
    newest: async () => sells ? { products: newest, count: newest.length } : null, faces: async () => ({ examples, counts: new Map() }),
    rows: () => sells ? { ofCategory: (c: { name: string }) => { const i = Number(c.name.split(" ")[1] ?? 80); return { name: c.name, href: `/r${i}`, products: async () => [book(i * 10), book(i * 10 + 1)] } }, ofPart: () => undefined } : null }
  const { prelude } = await prerender(await FolioHome({ facts: facts as unknown as HomeFacts }))
  return new Response(prelude).text()
}
const drawn = (newest: Product[], banner?: Section) => front({ newest, home: banner && [banner] })
const count = (html: string, part: RegExp) => [...html.matchAll(part)].length

it("opens with three of the newest covers, each a link with the book's name", async () => {
  const html = await drawn([book(1, false), book(2), book(3), book(4), book(5)])
  expect([...html.matchAll(/href="[^"]*\/products\/(book-\d)"/g)].map((m) => m[1])).toEqual(["book-2", "book-3", "book-4"])
  expect(html).toContain('alt="Book 2"')
  expect(count(html, /<h1/g)).toBe(1)
  expect(count(html, /<img[^>]*fetchPriority="high"/gi)).toBe(1)
})
it("opens without covers in a shop that has none", async () => {
  const html = await drawn([])
  expect(count(html, /<h1/g)).toBe(1)
  expect(html).not.toContain("<img")
})
it("puts the staff's banners beside the categories, in place of the covers", async () => {
  const one = { title: { en: "At sea" }, text: {}, button: { label: { en: "See the books" }, to: "/categories/fiction" } }
  const pair = await drawn([book(1)], { kind: "banners", banners: [one, one] }), single = await drawn([book(1)], { kind: "banner", ...one })
  for (const html of [pair, single]) expect(html).toMatch(/<nav aria-label="Categories">.*Fiction.*<\/nav>/)
  for (const html of [pair, single]) { expect(count(html, /<h1/g)).toBe(1); expect(html).toContain("At sea"); expect(html).not.toContain("book-1") }
})
it("shows each category with the cover of one of its products, or its name alone", async () => {
  const two = [...top, { ...top[0]!, id: "c2", name: "Travel", handle: "travel" }]
  const html = (await front({ categories: two, home: [{ kind: "categories" }], examples: new Map([["c1", book(1)]]) })).split('aria-labelledby="kinds"')[1]!
  expect([...html.matchAll(/href="[^"]*\/categories\/([a-z]+)"/g)].map((m) => m[1])).toEqual(["fiction", "travel"])
  expect(count(html, /<img/g)).toBe(1)
  expect(count(html, /fetchPriority="high"/gi)).toBe(0)
})
it.each([
  [2, [], 0], // Rows, one under the other.
  [4, ["Row 1", "Row 2"], 0], // The first row, then two short lists beside the panel.
  [6, ["Row 1", "Row 2"], 2],
  [9, ["Row 1", "Row 2"], 4], // Tabs for the rest, and the last one a row again.
])("shows each of %i categories once", async (n, short, tabs) => {
  const html = await front({ categories: several(n), newest: [book(900)] })
  expect([...html.matchAll(/<h3><a href="[^"]*">(Row \d)/g)].map((m) => m[1])).toEqual(short)
  expect(count(html, /role="tab"/g)).toBe(tabs)
  for (let i = 0; i < n; i++) expect(count(html, new RegExp(`Book ${i * 10}<`, "g")), `row ${i}`).toBe(1)
})
it("lets two lines of categories pass each other in a shop without a slogan", async () => {
  const plain = { ...w, shop: { ...w.shop, brand: { ...w.shop.brand, tagline: {} } } }
  const html = await front({ at: plain, categories: several(9), newest: [book(900)] })
  expect(html).toMatch(/<span>Row 0 \/ Row 1 \/ Row 2 \/ Row 3 \/ Row 4</)
  expect(html).toMatch(/<span>Row 5 \/ Row 6 \/ Row 7 \/ Row 8</)
})
it("shows what else a maker has, other kinds first, and nothing for a maker of one product", async () => {
  const kind = (n: number, id: string) => ({ ...book(n), categories: [{ id }] })
  const drawn = async (list: unknown[], author = {}) => { made.products = list; const el = await Maker({ w, region: { id: "r", currency_code: "ghs" } as never, brand: "row", product: "p1", ...author }); return el && renderToStaticMarkup(el) }
  const html = await drawn([kind(1, "a"), kind(2, "a"), kind(3, "b")])
  expect(html).toContain("More from Row")
  expect([...html!.matchAll(/<li>(Book \d)/g)].map((m) => m[1])).toEqual(["Book 3", "Book 2"])
  expect(await drawn([kind(1, "a")])).toBeNull()
  // An author goes before the brand, and leads to everything by the same hand.
  const written = await drawn([kind(1, "a"), kind(2, "a")], { author: { field: "Author", names: ["Ama Ata"] } })
  expect(written).toContain("More by Ama Ata"); expect(written).toMatch(/href="[^"]*\/products\?s(\.|%)[^"]*Ama\+Ata"/)
})
it("adds up what buyers gave, and shows no sums before anybody has", () => {
  const review = (stars: number, name: string) => ({ product: "p1", stars, words: "Good.", name, lang: "en" as const, at: "2026-12-01T10:00:00Z" })
  const html = renderToStaticMarkup(<Feedback w={w} rating={{ average: 4.3, count: 3, list: [review(5, "Esi"), review(5, "Yaw"), review(3, "Ama")] }} />)
  expect(html).toContain("5 out of 5 stars: 2"); expect(html).toContain("4 out of 5 stars: 0"); expect(html).toContain("3 out of 5 stars: 1")
  expect(count(html, /<strong>(Esi|Yaw|Ama)</g)).toBe(3)
  const none = renderToStaticMarkup(<Feedback w={w} write="/review" />)
  expect(none).toContain("No reviews yet"); expect(none).not.toContain("average")
  expect(renderToStaticMarkup(<>{Feedback({ w })}</>)).toBe("")
})
it("shows the newest articles above the footer unless staff turn them off, and says when names stand under the covers", () => {
  const article = (n: number) => ({ name: `a${n}`, title: { en: `Article ${n}` }, description: {}, date: `2026-01-0${n}T08:00:00Z`, body: { en: [{ kind: "paragraph", text: [{ text: "Words." }] }] } })
  const with_ = (themeSettings: object) => ({ ...w, shop: { ...w.shop, content: { ...w.shop.content, articles: [1, 2, 3, 4, 5].map(article) }, themeSettings } }) as unknown as typeof w
  const html = renderToStaticMarkup(around("Closing", with_({})))
  expect([...html.matchAll(/>(Article \d)</g)].map((m) => m[1])).toEqual(["Article 5", "Article 4", "Article 3", "Article 2"])
  expect(renderToStaticMarkup(around("Closing", with_({ folio: { articles: false } })))).toBe("")
  expect(renderToStaticMarkup(around("Closing", w))).toBe("")
  expect(renderToStaticMarkup(around("Header", with_({ folio: { names: "always" } })))).toContain('data-names="always"')
})
it("names the shop's pages elsewhere in the footer, and only those people know", async () => {
  const own = { ...w, shop: { ...w.shop, brand: { ...w.shop.brand, sameAs: ["https://www.facebook.com/shop", "https://notfacebook.com/shop", "https://www.wikidata.org/wiki/Q1", "https://x.com/shop"] } } }
  const html = await new Response((await prerender(around("Footer", own))).prelude).text()
  expect([...html.matchAll(/rel="noopener">([^<]+)</g)].map((m) => m[1])).toEqual(["Facebook", "X"])
})
it("fills a staff banner without a picture with covers, and no cover twice", async () => {
  const say = (en: string) => ({ title: { en }, text: {} }), banner = { kind: "banners", banners: [say("One"), say("Two"), say("Three"), say("Four")] } as unknown as Section
  const html = await drawn([1, 2, 3, 4, 5].map((n) => book(n)), banner), images = (part: string) => count(part, /<img/g)
  expect(html.split('<section class="banner"').slice(1).map(images)).toEqual([3, 1, 1, 0])
  expect(html).not.toContain("/products/book-")
  expect(count(html, /class="covers/g)).toBe(4)
})
it("links an author, but not several names in one text", async () => {
  expect(["Ama Ata", "J. R. Mensah", "Andrea Etienne"].map(onePerson)).toEqual([true, true, true])
  expect(["Ama Ata, Kofi Mensah", "Ama Ata and Kofi Mensah", "Ama Ata & Kofi Mensah", "Ama Ata; Kofi Mensah"].map(onePerson)).toEqual([false, false, false, false])
  made.products = [book(1), book(2)]
  const el = await Maker({ w, region: { id: "r", currency_code: "ghs" } as never, author: { field: "Author", names: ["Ama Ata, Kofi Mensah"] }, product: "p1" })
  expect(el).toBeNull()
})
it("lists a page of the shop once in the menu, also when staff put it there themselves", () => {
  const link = { label: { en: "Everything we sell" }, to: "/products" }
  const own = { ...w, shop: { ...w.shop, content: { ...w.shop.content, menu: [link] } } }
  const html = renderToStaticMarkup(around("Header", own))
  expect(count(html, /href="[^"]*\/products"/g)).toBe(1)
  expect(html).toContain("Everything we sell")
  expect(count(renderToStaticMarkup(around("Header", w)), /href="[^"]*\/products"/g)).toBe(1)
})
it("lets its own words and its brands pass by in a shop without categories", async () => {
  const said = { ...w, shop: { ...w.shop, brand: { ...w.shop.brand, tagline: { en: "Books by the sea" } } } }
  const all = (sells: boolean) => front({ at: said, categories: [], newest: [book(900)], sells })
  expect(await all(true)).toMatch(/class="band".*Books by the sea/)
  expect(await all(false)).not.toContain("band")
})
it("names a tab after the categories only where the menu has some", () => {
  const menus = contentSettings.parse({ menus: [{ place: "header", items: [{ label: { en: "Quick order" }, to: "/quick-order" }] }] }).menus
  const staffs = { ...w, shop: { ...w.shop, content: { ...w.shop.content, menus } } }, some = [{ id: "c1", name: "Fiction", handle: "fiction", children: [] }]
  const header = (at: typeof w, list: typeof some) => renderToStaticMarkup(around("Header", at, list as unknown as Parameters<typeof frameFacts>[1]))
  expect(count(header(w, some), /role="tab"/g)).toBe(2)
  const plain = header(staffs as typeof w, [])
  expect(count(plain, /role="tab"/g)).toBe(0)
  expect(plain).toMatch(/class="chart".*Quick order.*Compare/)
})
it("puts its own card wherever products stand", async () => {
  const [{ ownPartsOf }, { Covers }] = await Promise.all([import("@/themes/own-parts"), import("@/themes/folio/card")])
  expect((await ownPartsOf({ brand: { design: "folio" } })).Products).toBe(Covers)
})
