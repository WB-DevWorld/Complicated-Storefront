import { theme } from "../contract"
import { StudioBasket } from "./basket"
import { StudioCheckout } from "./checkout"
import { StudioList } from "./list"
import { StudioProduct } from "./product"
import settings from "./settings"

/** The theme "studio". Its header, footer and home page still stand in src/components/designs, until the contract takes those over. */
export default theme({ settings, List: StudioList, Basket: StudioBasket, Checkout: StudioCheckout, Product: StudioProduct })
