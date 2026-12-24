import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { prerender } from "react-dom/static"
import { expect, it, vi } from "vitest"
import { parseStorefronts } from "@/lib/config"
import type { Product } from "@/lib/medusa"
import { place } from "@/lib/page"
import type { Section } from "@/settings/content"

process.env.SESSION_SECRET = "test-only"
vi.mock("next/font/google", () => { const font = () => ({ variable: "f" }); return { Albert_Sans: font, Inter: font, Cabin: font, Figtree: font, IBM_Plex_Sans: font, Instrument_Sans: font, Mulish: font, Urbanist: font, Work_Sans: font } })
vi.mock("next/link", () => ({ default: ({ href, prefetch: _, ...rest }: { href: string; prefetch?: boolean }) => <a href={href} {...rest} />, useLinkStatus: () => ({ pending: false }) }))
vi.mock("@/components/catalogue/product-card", () => ({ Products: ({ list }: { list: Product[] }) => <ul>{list.map((p) => <li key={p.id}>{p.title}</li>)}</ul>, WaitingRail: () => null }))
const made = vi.hoisted(() => ({ products: [] as unknown[] }))
vi.mock("@/lib/catalogue", async (load) => ({ ...(await load<object>()), brands: async () => ({ brands: [{ name: "Row", handle: "row", names: ["Row"], count: 3 }], inCategory: new Map() }), listing: async () => made }))
vi.mock("@/lib/rates", () => ({ ratesFor: async () => null }))
const { FolioCategories, FolioLead, FolioMaker, FolioShelves } = await import("@/components/designs/folio")

const raw = JSON.parse(readFileSync("config/test.json", "utf8"))
const w = place(parseStorefronts(raw)[0]!, "gh", "en")
const book = (n: number, picture = true) => ({ id: `p${n}`, title: `Book ${n}`, handle: `book-${n}`, thumbnail: picture ? `http://127.0.0.1/${n}.jpg` : null, images: [], variants: [] }) as unknown as Product
const top = [{ id: "c1", name: "Fiction", handle: "fiction", parent_category_id: null, rank: 0, children: [] }] as unknown as Parameters<typeof FolioLead>[0]["top"]
const drawn = (newest: Product[], banner?: Section) => renderToStaticMarkup(<FolioLead examples={new Map()} counts={new Map()} w={w} top={top} banner={banner as Parameters<typeof FolioLead>[0]["banner"]} newest={newest} brands={[]} selling={null} />)
const count = (html: string, part: RegExp) => [...html.matchAll(part)].length

it("opens with three of the newest covers, each a link with the book's name", () => {
  const html = drawn([book(1, false), book(2), book(3), book(4), book(5)])
  expect([...html.matchAll(/href="[^"]*\/products\/(book-\d)"/g)].map((m) => m[1])).toEqual(["book-2", "book-3", "book-4"])
  expect(html).toContain('alt="Book 2"')
  expect(count(html, /<h1/g)).toBe(1)
  expect(count(html, /<img[^>]*fetchPriority="high"/gi)).toBe(1)
})
it("opens without covers in a shop that has none", () => {
  const html = drawn([])
  expect(count(html, /<h1/g)).toBe(1)
  expect(html).not.toContain("<img")
})
it("puts the staff's banners beside the categories, in place of the covers", () => {
  const one = { title: { en: "At sea" }, text: {}, button: { label: { en: "See the books" }, to: "/categories/fiction" } }
  const several = drawn([book(1)], { kind: "banners", banners: [one, one] }), single = drawn([book(1)], { kind: "banner", ...one })
  for (const html of [several, single]) expect(html).toMatch(/<nav aria-label="Categories">.*Fiction.*<\/nav>/)
  for (const html of [several, single]) { expect(count(html, /<h1/g)).toBe(1); expect(html).toContain("At sea"); expect(html).not.toContain("book-1") }
})
it("shows each category with the cover of one of its products, or its name alone", () => {
  const two = [...top, { ...top[0]!, id: "c2", name: "Travel", handle: "travel" }]
  const html = renderToStaticMarkup(<FolioCategories counts={new Map()} w={w} top={two} examples={new Map([["c1", book(1)]])} />)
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
  const rows = Array.from({ length: n }, (_, i) => ({ name: `Row ${i}`, href: `/r${i}`, products: async () => [book(i * 10), book(i * 10 + 1)] }))
  const { prelude } = await prerender(<FolioShelves rows={rows} selling={{ w, currency: "ghs", rates: null }} />)
  const html = await new Response(prelude).text()
  expect([...html.matchAll(/<h3><a href="[^"]*">(Row \d)/g)].map((m) => m[1])).toEqual(short)
  expect(count(html, /role="tab"/g)).toBe(tabs)
  for (let i = 0; i < n; i++) expect(count(html, new RegExp(`Book ${i * 10}<`, "g")), `row ${i}`).toBe(1)
})
it("lets two lines of categories pass each other in a shop without a slogan", async () => {
  const rows = Array.from({ length: 9 }, (_, i) => ({ name: `Row ${i}`, href: `/r${i}`, products: async () => [book(i * 10), book(i * 10 + 1)] }))
  const plain = { ...w, shop: { ...w.shop, brand: { ...w.shop.brand, tagline: {} } } }
  const { prelude } = await prerender(<FolioShelves rows={rows} selling={{ w: plain, currency: "ghs", rates: null }} />)
  const html = await new Response(prelude).text()
  expect(html).toMatch(/<span>Row 0 \/ Row 1 \/ Row 2 \/ Row 3 \/ Row 4</)
  expect(html).toMatch(/<span>Row 5 \/ Row 6 \/ Row 7 \/ Row 8</)
})
it("shows what else a maker has, other kinds first, and nothing for a maker of one product", async () => {
  const kind = (n: number, id: string) => ({ ...book(n), categories: [{ id }] })
  const drawn = async (list: unknown[]) => { made.products = list; const el = await FolioMaker({ w, region: { id: "r", currency_code: "ghs" } as never, handle: "row", product: "p1" }); return el && renderToStaticMarkup(el) }
  const html = await drawn([kind(1, "a"), kind(2, "a"), kind(3, "b")])
  expect(html).toContain("More from Row")
  expect([...html!.matchAll(/<li>(Book \d)/g)].map((m) => m[1])).toEqual(["Book 3", "Book 2"])
  expect(await drawn([kind(1, "a")])).toBeNull()
})
