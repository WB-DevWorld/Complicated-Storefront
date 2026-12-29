import { theme } from "../contract"
import { StudioBasket } from "./basket"
import { StudioCheckout } from "./checkout"
import { StudioList } from "./list"
import { StudioProduct } from "./product"
import settings from "./settings"

/** The theme "studio". Its header, menu, footer and lower bar are in frame.tsx. Its home page still stands in src/components/designs. */
export default theme({ settings, List: StudioList, Basket: StudioBasket, Checkout: StudioCheckout, Product: StudioProduct })
