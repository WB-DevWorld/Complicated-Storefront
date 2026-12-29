import { theme } from "../contract"
import { BloomBasket } from "./basket"
import { BloomCheckout } from "./checkout"
import { BloomHome } from "./home"
import { BloomList } from "./list"
import { BloomProduct } from "./product"
import settings from "./settings"

/** The theme "bloom". Its header and footer are in frame.tsx. */
export default theme({ settings, Home: BloomHome, List: BloomList, Product: BloomProduct, Basket: BloomBasket, Checkout: BloomCheckout })
