import type { ReactNode } from "react"
import type { Storefront } from "@/lib/config"
import type { Design } from "@/settings/brand"
import type { Section } from "@/settings/content"
import { ArticleCards } from "../articles"
import { Dock, Footer, Header } from "../header"
import { AtlasCategoryTop } from "@/themes/atlas/category-top"
import { AtlasDock, AtlasFooter, AtlasHeader } from "@/themes/atlas/frame"
import { BloomDock, BloomFooter, BloomHeader } from "./bloom-header"
import { BloomHome } from "./bloom-home"
import { ClayCategories, ClayCategoryTop, ClayDock, ClayFooter, ClayHeader, ClayLead, ClayShelf, ClayStories } from "./clay"
import { FolioCategories, FolioDock, FolioFooter, FolioHeader, FolioLead, FolioClosing, FolioShelves } from "./folio"
import { type CategoriesProps, type CategoryTopProps, Lead, type LeadProps, type NewestProps, order, type SceneProps, Shelves, type ShelvesProps, Title, type TitleProps } from "./home"
import { MarketCategories, MarketDock, MarketFooter, MarketHeader, MarketLead, MarketNewest, MarketScene, MarketShelves } from "./market"
import { StudioCategoryTop } from "./studio"
import { StudioStories } from "./studio-stories"
import { StudioFooter, StudioHeader } from "./studio-frame"
import { StudioHome } from "./studio-home"
import { VoltWritten, type WrittenProps } from "./volt-page"
import { VoltCategories, VoltDock, VoltFooter, VoltHeader, VoltLead, VoltShelves, VoltTitle } from "./volt"

/**
 * The parts of the frame and of the home page (home.tsx) a design may draw in its own way. What it leaves out is the usual part, so
 * most of a design is its stylesheet, <name>.css beside this file, with every rule under
 * [data-design="<name>"]. How to add one: docs/architecture/DESIGNS.md.
 */
type Parts = Pick<typeof import("../header"), "Header" | "Footer" | "Dock"> & {
  Lead: (p: LeadProps) => ReactNode; Shelves: (p: ShelvesProps) => ReactNode
  /** The heading of a row of products. */
  Title: (p: TitleProps) => ReactNode
  /** In place of the category tiles. */
  Categories?: (p: CategoriesProps) => ReactNode
  /** In place of the row of newest products. It also gets the rows staff put right behind it. */
  Newest?: (p: NewestProps) => ReactNode
  /** In place of two banners further down, when the first leads to a category. */
  Scene?: (p: SceneProps) => ReactNode
  /** In place of the plain name on a category's page. */
  CategoryTop?: (p: CategoryTopProps) => ReactNode
  /** Above the list of all products and the results of a search: a row of the main categories. */
  Shelf?: (p: { w: CategoryTopProps["w"] }) => ReactNode
  /** A list of articles. */
  Stories: typeof ArticleCards
  /** A page staff wrote, such as contact or delivery. */
  Written?: (p: WrittenProps) => ReactNode
  /** Between a page and the newsletter, on every page. */
  Closing?: (p: { w: CategoryTopProps["w"] }) => ReactNode
  /** What stands under the Lead when staff arranged nothing. */
  order: Section[]
  /** How many products a row on the home page asks for. */
  many: number
  /** How many categories the home page shows. */
  kinds: number
  /** How many of the first categories Shelves gets. */
  rails: number
  /** How many articles the home page shows. */
  stories: number
}
const usual: Parts = { Header, Footer, Dock, Title, Lead, Shelves, Stories: ArticleCards, order, many: 6, kinds: 10, rails: 4, stories: 3 }

const own: Record<Design, Partial<Parts>> = {
  market: { Header: MarketHeader, Footer: MarketFooter, Dock: MarketDock, Lead: MarketLead, Categories: MarketCategories, Newest: MarketNewest, Shelves: MarketShelves, Scene: MarketScene, many: 10, kinds: 12 },
  studio: { Header: StudioHeader, Footer: StudioFooter, CategoryTop: StudioCategoryTop, Stories: StudioStories, many: 10 },
  bloom: { Header: BloomHeader, Footer: BloomFooter, Dock: BloomDock },
  volt: { Header: VoltHeader, Footer: VoltFooter, Dock: VoltDock, Title: VoltTitle, Written: VoltWritten, Lead: VoltLead, Categories: VoltCategories, Shelves: VoltShelves, order: [{ kind: "shelves" }, { kind: "newest" }], many: 14, kinds: 8, rails: 6, stories: 4 },
  folio: { Header: FolioHeader, Footer: FolioFooter, Dock: FolioDock, Lead: FolioLead, Categories: FolioCategories, Closing: FolioClosing, Shelves: FolioShelves, order: [{ kind: "newest" }, { kind: "shelves" }], many: 10, rails: 9 },
  clay: { Header: ClayHeader, Footer: ClayFooter, Dock: ClayDock, Lead: ClayLead, Categories: ClayCategories, CategoryTop: ClayCategoryTop, Shelf: ClayShelf, Stories: ClayStories, many: 8 },
  atlas: { Header: AtlasHeader, Footer: AtlasFooter, Dock: AtlasDock, CategoryTop: AtlasCategoryTop },
}

export const partsOf = (shop: Storefront): Parts => ({ ...usual, ...own[shop.brand.design] })

/** A design may draw the whole home page, with the parts staff arranged in it. The others share the usual one. */
const homes: Partial<Record<Design, typeof BloomHome>> = { bloom: BloomHome, studio: StudioHome }
export const homeOf = (shop: Storefront) => homes[shop.brand.design]
