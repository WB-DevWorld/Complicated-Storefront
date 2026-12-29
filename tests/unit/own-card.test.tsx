import { readFileSync } from "node:fs"
import { prerender } from "react-dom/static"
import { expect, it, vi } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { place } from "@/lib/page"

vi.mock("@/themes/volt/parts", () => ({ default: { Products: ({ list, rail }: { list: { id: string }[]; rail?: boolean }) => <ol data-own={rail ? "row" : "grid"}>{list.map((p) => <li key={p.id}>{p.id}</li>)}</ol> } }))
vi.mock("@/themes/clay/parts", () => ({ default: {} }))
vi.mock("@/commerce/card", () => ({ cardsOf: async (list: { id: string; title: string }[]) => list.map((p) => ({ id: p.id, title: p.title, product: p, href: "/p", page: "/p", pictures: [], colours: { all: [], plain: [] }, kinds: [], specs: () => [] })) }))
const { Products } = await import("@/components/catalogue/product-card")

const [north] = JSON.parse(readFileSync("config/test.json", "utf8")), product = { id: "p1", title: "Tin", handle: "tin", thumbnail: null, images: [], variants: [], options: [], categories: [] }
const drawn = async (design: string, rail?: boolean) => {
  const [shop] = parseStorefronts([{ ...north, brand: { ...north.brand, design } }])
  return new Response((await prerender(<Products list={[product] as never} rail={rail} w={place(shop!, "gh", "en")} currency="ghs" rates={null} />)).prelude).text()
}
it("puts products on the theme's own card on every page, and on the usual one where it has none", async () => {
  expect(await drawn("volt")).toBe('<ol data-own="grid"><li>p1</li></ol>')
  expect(await drawn("volt", true)).toContain('data-own="row"')
  for (const design of ["clay", "market"]) expect(await drawn(design)).toContain('<li class="card">')
})
