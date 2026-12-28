import { theme } from "../contract"
import { StudioProduct } from "./product"
import settings from "./settings"

/** The theme "studio". It draws the product page; its other parts and its stylesheet are in src/components/designs. */
export default theme({ settings, Product: StudioProduct })
