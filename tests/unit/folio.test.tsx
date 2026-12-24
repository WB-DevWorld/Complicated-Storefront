import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"
import { parseStorefronts } from "@/lib/config"
import type { Product } from "@/lib/medusa"
import { place } from "@/lib/page"
import type { Section } from "@/settings/content"

process.env.SESSION_SECRET = "test-only"
vi.mock("next/link", () => ({ default: ({ href, prefetch: _, ...rest }: { href: string; prefetch?: boolean }) => <a href={href} {...rest} />, useLinkStatus: () => ({ pending: false }) }))
const { FolioCategories, FolioLead } = await import("@/components/designs/folio")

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
  expect(several).toMatch(/<nav aria-label="Categories">.*Fiction.*<\/nav>/)
  expect(single).not.toContain("<nav")
  for (const html of [several, single]) { expect(count(html, /<h1/g)).toBe(1); expect(html).toContain("At sea"); expect(html).not.toContain("book-1") }
})
it("shows each category with the cover of one of its products, or its name alone", () => {
  const two = [...top, { ...top[0]!, id: "c2", name: "Travel", handle: "travel" }]
  const html = renderToStaticMarkup(<FolioCategories counts={new Map()} w={w} top={two} examples={new Map([["c1", book(1)]])} />)
  expect([...html.matchAll(/href="[^"]*\/categories\/([a-z]+)"/g)].map((m) => m[1])).toEqual(["fiction", "travel"])
  expect(count(html, /<img/g)).toBe(1)
  expect(count(html, /fetchPriority="high"/gi)).toBe(0)
})
