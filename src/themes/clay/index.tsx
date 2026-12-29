import { theme } from "../contract"
import { ClayBasket } from "./basket"
import { ClayCheckout } from "./checkout"
import { ClayHome } from "./home"
import { ClayList } from "./list"
import { ClayProduct } from "./product"
import settings from "./settings"

/** The theme "clay". Its header and footer are in frame.tsx, and the parts it lends to shared pages in parts.tsx. */
export default theme({ settings, Home: ClayHome, List: ClayList, Product: ClayProduct, Basket: ClayBasket, Checkout: ClayCheckout })
