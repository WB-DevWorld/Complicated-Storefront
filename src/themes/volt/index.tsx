import { theme } from "../contract"
import { VoltBasket } from "./basket"
import { VoltCheckout } from "./checkout"
import { VoltList } from "./list"
import { VoltProduct } from "./product"
import settings from "./settings"

/** The theme "volt". Its frame and home page still stand in src/components/designs, until the contract takes those over. */
export default theme({ settings, List: VoltList, Product: VoltProduct, Basket: VoltBasket, Checkout: VoltCheckout })
