import { theme } from "../contract"
import { VoltBasket } from "./basket"
import { VoltCheckout } from "./checkout"
import { VoltList } from "./list"
import { VoltProduct } from "./product"
import settings from "./settings"

/** The theme "volt". Its header and footer are in frame.tsx; its home page still stands in src/components/designs. */
export default theme({ settings, List: VoltList, Product: VoltProduct, Basket: VoltBasket, Checkout: VoltCheckout })
