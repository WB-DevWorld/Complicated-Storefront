import { theme } from "../contract"
import { BloomBasket } from "./basket"
import { BloomCheckout } from "./checkout"
import { BloomList } from "./list"
import { BloomProduct } from "./product"
import settings from "./settings"

/** The theme "bloom". Its header and footer are in frame.tsx; its home page still stands in src/components/designs. */
export default theme({ settings, List: BloomList, Product: BloomProduct, Basket: BloomBasket, Checkout: BloomCheckout })
