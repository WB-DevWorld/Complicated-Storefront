import { theme } from "../contract"
import { AtlasBasket } from "./basket"
import { AtlasCheckout } from "./checkout"
import { AtlasHome } from "./home"
import { AtlasList } from "./list"
import { AtlasPage } from "./page"
import { AtlasProduct } from "./product"
import settings from "./settings"

/** The theme "atlas". Its header and footer are in frame.tsx. */
export default theme({ settings, Home: AtlasHome, List: AtlasList, Product: AtlasProduct, Basket: AtlasBasket, Checkout: AtlasCheckout, Written: AtlasPage })
