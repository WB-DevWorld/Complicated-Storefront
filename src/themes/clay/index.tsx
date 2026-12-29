import { theme } from "../contract"
import { ClayBasket } from "./basket"
import { ClayCheckout } from "./checkout"
import { ClayList } from "./list"
import { ClayProduct } from "./product"
import settings from "./settings"

/** The theme "clay". Its frame and home page still stand in src/components/designs, until the contract takes those over. */
export default theme({ settings, List: ClayList, Product: ClayProduct, Basket: ClayBasket, Checkout: ClayCheckout })
