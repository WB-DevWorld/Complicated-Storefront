import type { Row } from "@/commerce/home"
import type { Count } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import type { Product, Region } from "@/lib/medusa"
import type { place } from "@/lib/page"
import type { Section } from "@/settings/content"
import type { Selling } from "../catalogue/product-card"
import { Shelf } from "../catalogue/shelf"
import type { Branch } from "../catalogue/tree"
import { Banner, Banners } from "../content"

export type { Row } from "@/commerce/home"
export { Shelf, Title, type TitleProps } from "../catalogue/shelf"

/** The parts of the home page a design may draw in its own way, and the usual ones. */
type Where = ReturnType<typeof place>
export type LeadProps = {
  w: Where
  /** The first level of categories. */
  top: Branch[]
  /** What staff put first, when that is a banner or several side by side. The page doesn't draw it again. */
  banner?: Extract<Section, { kind: "banner" | "banners" }>
  /** In stock, newest first, and the makers with most of them. Both empty when nothing can be sold here. */
  newest: Product[]; brands: Count[]; selling: Selling | null
  /** One product of each category, for its picture, and how many products each has. Empty unless the design draws its own Categories. */
  examples: Map<string, Product>; counts: Map<string, number>
}
/** `examples` holds one product of each category, for its picture. */
export type CategoriesProps = { w: Where; top: Branch[]; examples: Map<string, Product>; counts: Map<string, number> }
/** `newest` and `region` are for a design that has something else to show while the shop has no categories. */
export type ShelvesProps = { rows: Row[]; selling: Selling; newest?: Product[]; region?: Region }
/** `rows` are the categories and collections staff put right behind the newest products. `first`: its first picture is the page's largest. */
export type NewestProps = { newest: Product[]; rows: Row[]; selling: Selling; first: boolean }
type Told = Extract<Section, { kind: "banners" }>["banners"][number]
/** Two banners, not at the top of the page, of which the first leads to a category. `row` is that category. */
export type SceneProps = { w: Where; banners: [Told, Told]; row: Row; selling: Selling }

/** The top of the page. It holds the page's only h1, and in a design's own version the only picture that may have priority. */
export function Lead({ w, banner }: LeadProps) {
  const { shop, country, lang } = w
  return <>
    <div className="welcome"><h1>{shop.name} {countryName(country, lang)}</h1>{shop.brand.tagline[lang] && <p>{shop.brand.tagline[lang]}</p>}</div>
    {banner?.kind === "banner" && <Banner w={w} banner={banner} first />}
    {banner?.kind === "banners" && <Banners w={w} part={banner} first />}
  </>
}
/** A row of products for each of the first categories. */
export function Shelves({ rows, selling }: ShelvesProps) {
  return rows.map((row) => <Shelf key={row.href} row={row} selling={selling} />)
}
/** What stands under the opening when staff arranged nothing. */
export const order: Section[] = [{ kind: "categories" }, { kind: "newest" }, { kind: "shelves" }]
