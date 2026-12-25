import { theme } from "../contract"
import { ClayProduct } from "./product"
import settings from "./settings"

/** The theme "clay". So far it draws the product page; its other parts and its stylesheet are in src/components/designs. */
export default theme({ settings, Product: ClayProduct })
