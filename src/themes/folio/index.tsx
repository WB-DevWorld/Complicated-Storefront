import { theme } from "../contract"
import { FolioBasket } from "./basket"
import { FolioList } from "./list"
import { FolioProduct } from "./product"
import settings from "./settings"

/** The theme "folio". It draws the lists, the product page and the basket; its other parts are in src/components/designs. */
export default theme({ settings, Basket: FolioBasket, List: FolioList, Product: FolioProduct })
