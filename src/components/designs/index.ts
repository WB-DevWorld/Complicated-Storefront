import type { ReactNode } from "react"
import type { Storefront } from "@/lib/config"
import type { Design } from "@/settings/brand"
import { Dock, Footer, Header } from "../header"
import { type CategoriesProps, Lead, type LeadProps, type NewestProps, type SceneProps, Shelves, type ShelvesProps } from "./home"
import { MarketCategories, MarketDock, MarketFooter, MarketHeader, MarketLead, MarketNewest, MarketScene, MarketShelves } from "./market"

/**
 * The parts of the usual frame and of the usual home page (home-view.tsx) a design may draw in its own way. What it leaves out is the
 * usual part. Only Market has any: every other design is a theme of its own in src/themes (docs/architecture/THEMES.md).
 */
type Parts = Pick<typeof import("../header"), "Header" | "Footer" | "Dock"> & {
  Lead: (p: LeadProps) => ReactNode; Shelves: (p: ShelvesProps) => ReactNode
  /** In place of the category tiles. */
  Categories?: (p: CategoriesProps) => ReactNode
  /** In place of the row of newest products. It also gets the rows staff put right behind it. */
  Newest?: (p: NewestProps) => ReactNode
  /** In place of two banners further down, when the first leads to a category. */
  Scene?: (p: SceneProps) => ReactNode
  /** How many products a row on the home page asks for. */
  many: number
  /** How many categories the home page shows. */
  kinds: number
}
const usual: Parts = { Header, Footer, Dock, Lead, Shelves, many: 6, kinds: 10 }

const own: Partial<Record<Design, Partial<Parts>>> = {
  market: { Header: MarketHeader, Footer: MarketFooter, Dock: MarketDock, Lead: MarketLead, Categories: MarketCategories, Newest: MarketNewest, Shelves: MarketShelves, Scene: MarketScene, many: 10, kinds: 12 },
}

export const partsOf = (shop: Storefront): Parts => ({ ...usual, ...own[shop.brand.design] })
