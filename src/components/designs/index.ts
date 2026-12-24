import type { ReactNode } from "react"
import type { Storefront } from "@/lib/config"
import type { Product } from "@/lib/medusa"
import type { place } from "@/lib/page"
import type { Design } from "@/settings/brand"
import { BloomHeader } from "./bloom-header"
import { BloomHome } from "./bloom-home"
import type { Section } from "@/settings/content"
import type { Selling } from "../catalogue/product-card"
import type { Branch } from "../catalogue/tree"
import { Dock, Footer, Header } from "../header"
import { StudioCategories, StudioLead } from "./studio"

/**
 * The parts a design may draw in its own way. What it leaves out is the usual part, so most of a
 * design is its stylesheet, <name>.css beside this file, with every rule under
 * [data-design="<name>"]. How to add one: docs/architecture/DESIGNS.md.
 */
const usual = { Header, Footer, Dock }

type Where = ReturnType<typeof place>
/** The top of the home page: its h1, and the first part when that is a banner. `newest` can be bought now. */
export type LeadProps = { w: Where; banner?: Extract<Section, { kind: "banner" }>; newest: Product[]; selling: Selling | null }
/** `examples` holds one product of each category, for its picture. */
export type CategoriesProps = { w: Where; top: Branch[]; examples: Map<string, Product> }
type Parts = typeof usual & { Lead?: (p: LeadProps) => ReactNode; Categories?: (p: CategoriesProps) => ReactNode }

const own: Record<Design, Partial<Parts>> = { market: {}, studio: { Lead: StudioLead, Categories: StudioCategories }, bloom: { Header: BloomHeader }, volt: {}, folio: {}, clay: {} }

export const partsOf = (shop: Storefront): Parts => ({ ...usual, ...own[shop.brand.design] })

/** A design may draw the whole home page, with the parts staff arranged in it. The others share the usual one. */
const homes: Partial<Record<Design, typeof BloomHome>> = { bloom: BloomHome }
export const homeOf = (shop: Storefront) => homes[shop.brand.design]
