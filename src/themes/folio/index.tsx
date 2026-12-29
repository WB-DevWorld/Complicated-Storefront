import { theme } from "../contract"
import { FolioList } from "./list"
import { FolioProduct } from "./product"
import settings from "./settings"

/** The theme "folio". It draws the lists and the product page; its other parts and its stylesheet are in src/components/designs. */
export default theme({ settings, List: FolioList, Product: FolioProduct })
