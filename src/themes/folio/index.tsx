import { theme } from "../contract"
import { FolioBasket } from "./basket"
import { FolioCheckout } from "./checkout"
import { FolioHome } from "./home"
import { FolioList } from "./list"
import { FolioProduct } from "./product"
import settings from "./settings"

/** The theme "folio". It draws the home page, the lists, the product page, the basket and the checkout; what stands around them is in frame.tsx. */
export default theme({ settings, Basket: FolioBasket, Checkout: FolioCheckout, Home: FolioHome, List: FolioList, Product: FolioProduct })
