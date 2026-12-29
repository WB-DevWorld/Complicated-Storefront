import { theme } from "../contract"
import { VoltBasket } from "./basket"
import { VoltCheckout } from "./checkout"
import { VoltHome } from "./home"
import { VoltList } from "./list"
import { VoltWritten } from "./page"
import { VoltProduct } from "./product"
import settings from "./settings"

/** The theme "volt". Its header and footer are in frame.tsx, and what shared pages take from it in parts.tsx. */
export default theme({ settings, Home: VoltHome, List: VoltList, Product: VoltProduct, Basket: VoltBasket, Checkout: VoltCheckout, Written: VoltWritten })
