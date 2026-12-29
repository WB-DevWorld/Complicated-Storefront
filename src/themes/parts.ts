import { ArticleCards } from "@/components/articles"
import { Title } from "@/components/catalogue/shelf"
import type { Storefront } from "@/lib/config"
import type { Parts } from "./contract"
import { ownPartsOf } from "./own-parts"

type Whole = Required<Omit<Parts, "Shelf" | "Products">> & Pick<Parts, "Shelf">
const usual: Whole = { Stories: ArticleCards, Title, many: 6, rails: 4, stories: 3 }

/** The theme's own, or else the usual ones. Market has no theme, but as long a row on a page of the staff's as on its home page. */
export const themePartsOf = async (shop: Storefront): Promise<Whole> => ({ ...usual, ...(shop.brand.design === "market" && { many: 10 }), ...await ownPartsOf(shop) })
