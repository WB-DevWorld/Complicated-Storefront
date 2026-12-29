import { theme } from "../contract"
import { FolioBasket } from "./basket"
import { FolioCheckout } from "./checkout"
import { FolioList } from "./list"
import { FolioProduct } from "./product"
import settings from "./settings"

/** The theme "folio". It draws the lists, the product page, the basket and the checkout; its other parts are in src/components/designs. */
export default theme({ settings, Basket: FolioBasket, Checkout: FolioCheckout, List: FolioList, Product: FolioProduct })
