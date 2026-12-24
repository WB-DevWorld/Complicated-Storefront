import type { ReactNode } from "react"
import type { Storefront } from "@/lib/config"
import type { Design } from "@/settings/brand"
import type { Section } from "@/settings/content"
import { Dock, Footer, Header } from "../header"
import { BloomHeader } from "./bloom-header"
import { BloomHome } from "./bloom-home"
import { FolioCategories, FolioLead } from "./folio"
import { type CategoriesProps, Lead, type LeadProps, order, Shelves, type ShelvesProps, type TitleProps } from "./home"
import { MarketCategories, MarketFooter, MarketHeader, MarketLead, MarketShelves } from "./market"
import { StudioCategories, StudioLead, StudioShelves, StudioTitle } from "./studio"
import { StudioFooter, StudioHeader } from "./studio-frame"
import { VoltHeader, VoltLead, VoltShelves } from "./volt"

/**
 * The parts of the frame and of the home page (home.tsx) a design may draw in its own way. What it leaves out is the usual part, so
 * most of a design is its stylesheet, <name>.css beside this file, with every rule under
 * [data-design="<name>"]. How to add one: docs/architecture/DESIGNS.md.
 */
type Parts = Pick<typeof import("../header"), "Header" | "Footer" | "Dock"> & {
  Lead: (p: LeadProps) => ReactNode; Shelves: (p: ShelvesProps) => ReactNode
  /** In place of the category tiles. */
  Categories?: (p: CategoriesProps) => ReactNode
  /** In place of the plain name on a category's page. */
  Title?: (p: TitleProps) => ReactNode
  /** What stands under the Lead when staff arranged nothing. */
  order: Section[]
  /** How many products a row on the home page asks for. */
  many: number
  /** How many categories the home page shows. */
  kinds: number
}
const usual: Parts = { Header, Footer, Dock, Lead, Shelves, order, many: 6, kinds: 10 }

const own: Record<Design, Partial<Parts>> = {
  market: { Header: MarketHeader, Footer: MarketFooter, Lead: MarketLead, Categories: MarketCategories, Shelves: MarketShelves, many: 10, kinds: 12 },
  studio: { Header: StudioHeader, Footer: StudioFooter, Lead: StudioLead, Categories: StudioCategories, Title: StudioTitle, Shelves: StudioShelves, order: [{ kind: "categories" }, { kind: "shelves" }, { kind: "newest" }], many: 10 },
  bloom: { Header: BloomHeader },
  volt: { Header: VoltHeader, Lead: VoltLead, Shelves: VoltShelves, order: [{ kind: "newest" }, { kind: "shelves" }] },
  folio: { Lead: FolioLead, Categories: FolioCategories },
  clay: {},
}

export const partsOf = (shop: Storefront): Parts => ({ ...usual, ...own[shop.brand.design] })

/** A design may draw the whole home page, with the parts staff arranged in it. The others share the usual one. */
const homes: Partial<Record<Design, typeof BloomHome>> = { bloom: BloomHome }
export const homeOf = (shop: Storefront) => homes[shop.brand.design]
