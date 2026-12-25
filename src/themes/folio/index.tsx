import { theme } from "../contract"
import { FolioProduct } from "./product"
import settings from "./settings"

/** The theme "folio". It draws the product page; its other parts and its stylesheet are in src/components/designs. */
export default theme({ settings, Product: FolioProduct })
