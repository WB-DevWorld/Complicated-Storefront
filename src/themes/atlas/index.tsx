import { theme } from "../contract"
import { AtlasBasket } from "./basket"
import { AtlasCheckout } from "./checkout"
import { AtlasHome } from "./home"
import { AtlasList } from "./list"
import { AtlasPage } from "./page"
import { AtlasProduct } from "./product"
import settings from "./settings"

/** The theme "atlas". Its frame is still registered in src/components/designs, until the contract takes that over. */
export default theme({ settings, Home: AtlasHome, List: AtlasList, Product: AtlasProduct, Basket: AtlasBasket, Checkout: AtlasCheckout, Written: AtlasPage })
