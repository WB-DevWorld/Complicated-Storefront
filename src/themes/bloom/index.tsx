import { theme } from "../contract"
import { BloomBasket } from "./basket"
import { BloomCheckout } from "./checkout"
import { BloomList } from "./list"
import { BloomProduct } from "./product"
import settings from "./settings"

/** The theme "bloom". Its frame and home page still stand in src/components/designs, until the contract takes those over. */
export default theme({ settings, List: BloomList, Product: BloomProduct, Basket: BloomBasket, Checkout: BloomCheckout })
