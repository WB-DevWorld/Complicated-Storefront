import type { ReactNode } from "react"
import type { Storefront } from "@/lib/config"
import type { Design } from "@/settings/brand"
import type { Section } from "@/settings/content"
import { Dock, Footer, Header } from "../header"
import { ClayCategories, ClayHeader, ClayLead } from "./clay"
import { FolioCategories, FolioLead } from "./folio"
import { type CategoriesProps, Lead, type LeadProps, order, Shelves, type ShelvesProps } from "./home"
import { StudioCategories, StudioLead } from "./studio"
import { VoltCategories, VoltHeader, VoltLead, VoltShelves } from "./volt"

/**
 * The parts of the frame and of the home page (home.tsx) a design may draw in its own way. What it leaves out is the usual part, so
 * most of a design is its stylesheet, <name>.css beside this file, with every rule under
 * [data-design="<name>"]. How to add one: docs/architecture/DESIGNS.md.
 */
type Parts = Pick<typeof import("../header"), "Header" | "Footer" | "Dock"> & {
  Lead: (p: LeadProps) => ReactNode; Shelves: (p: ShelvesProps) => ReactNode
  /** In place of the category tiles. */
  Categories?: (p: CategoriesProps) => ReactNode
  /** What stands under the Lead when staff arranged nothing. */
  order: Section[]
  /** How many products a row on the home page asks for. */
  many: number
  /** How many of the first categories Shelves gets. */
  rails: number
}
const usual: Parts = { Header, Footer, Dock, Lead, Shelves, order, many: 6, rails: 4 }

const own: Record<Design, Partial<Parts>> = {
  market: {},
  studio: { Lead: StudioLead, Categories: StudioCategories },
  bloom: {},
  volt: { Header: VoltHeader, Lead: VoltLead, Categories: VoltCategories, Shelves: VoltShelves, order: [{ kind: "newest" }, { kind: "shelves" }], many: 13, rails: 6 },
  folio: { Lead: FolioLead, Categories: FolioCategories },
  clay: { Header: ClayHeader, Lead: ClayLead, Categories: ClayCategories, many: 8 },
}

export const partsOf = (shop: Storefront): Parts => ({ ...usual, ...own[shop.brand.design] })
