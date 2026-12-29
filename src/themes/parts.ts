import { ArticleCards } from "@/components/articles"
import { Title } from "@/components/catalogue/shelf"
import type { Storefront } from "@/lib/config"
import type { Design } from "@/settings/brand"
import type { Parts } from "./contract"

/** The themes with small parts of their own (contract.ts). Not in the registry, so that an article doesn't bring the themes' pages along. */
const parts: Partial<Record<Design, () => Promise<{ default: Parts }>>> = {
  volt: () => import("./volt/parts"),
  clay: () => import("./clay/parts"),
  folio: () => import("./folio/parts"),
  studio: () => import("./studio/parts"),
}
type Whole = Required<Omit<Parts, "Shelf">> & Pick<Parts, "Shelf">
const usual: Whole = { Stories: ArticleCards, Title, many: 6, rails: 4, stories: 3 }

/** The theme's own, or else the usual ones. Market has no theme, but as long a row on a page of the staff's as on its home page. */
export const themePartsOf = async (shop: Storefront): Promise<Whole> => ({ ...usual, ...(shop.brand.design === "market" && { many: 10 }), ...(await parts[shop.brand.design]?.())?.default })
