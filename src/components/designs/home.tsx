import Link from "next/link"
import { type ReactNode, Suspense } from "react"
import type { Count } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import type { Product, Region } from "@/lib/medusa"
import type { place } from "@/lib/page"
import type { Section } from "@/settings/content"
import { Pending } from ".."
import { Products, type Selling, WaitingRail } from "../catalogue/product-card"
import type { Branch } from "../catalogue/tree"
import { Banner, Banners } from "../content"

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
/** The top of a category's page, with the page's only h1. `example` is one of its products, for its picture. */
export type CategoryTopProps = { w: Where; handle: string; title: string; example?: Product; /** The page above it. */ up?: { name: string; tail: string } }
/** The maker of the product on the page, by the last part of its address. */
export type MakerProps = { w: Where; region: Region; handle: string; /** The product's id. */ product: string }
export type Row = { name: string; href: string; products: () => Promise<Product[]> }
export type TitleProps = { id?: string; children: string }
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
export const Title = ({ id, children }: TitleProps) => <h2 id={id}>{children}</h2>
/** A row of products for each of the first categories. */
export function Shelves({ rows, selling }: ShelvesProps) {
  return rows.map((row) => <Shelf key={row.href} row={row} selling={selling} />)
}
/** One row of products. It comes after the rest of the page, and not at all with fewer than two. */
type ShelfProps = { row: Row; selling: Selling; /** The design's own heading. */ Heading?: (p: TitleProps) => ReactNode }
export function Shelf({ Heading = Title, ...props }: ShelfProps) {
  return <Suspense fallback={<section className="section"><header><Heading>{props.row.name}</Heading></header><WaitingRail /></section>}><Filled {...props} Heading={Heading} /></Suspense>
}
async function Filled({ row: { name, href, products }, selling, Heading }: Required<ShelfProps>) {
  const list = await products()
  return list.length < 2 ? null : <section className="section" aria-label={name}>
    <header><Heading>{name}</Heading><Link href={href} prefetch={false}>{selling.w.t.seeAll}<span className="unseen">: {name}</span><Pending /></Link></header>
    <Products list={list} rail {...selling} />
  </section>
}
/** What stands under the opening when staff arranged nothing. */
export const order: Section[] = [{ kind: "categories" }, { kind: "newest" }, { kind: "shelves" }]
