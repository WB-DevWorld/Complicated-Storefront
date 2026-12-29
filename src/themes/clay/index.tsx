import { theme } from "../contract"
import { ClayBasket } from "./basket"
import { ClayCheckout } from "./checkout"
import { ClayList } from "./list"
import { ClayProduct } from "./product"
import settings from "./settings"

/** The theme "clay". Its header and footer are in frame.tsx; its home page still stands in src/components/designs. */
export default theme({ settings, List: ClayList, Product: ClayProduct, Basket: ClayBasket, Checkout: ClayCheckout })
