import { theme } from "../contract"
import { StudioBasket } from "./basket"
import { StudioCheckout } from "./checkout"
import { StudioHome } from "./home"
import { StudioList } from "./list"
import { StudioProduct } from "./product"
import settings from "./settings"

/** The theme "studio". Its header, menu, footer and lower bar are in frame.tsx. How it draws articles is in parts.tsx. */
export default theme({ settings, Home: StudioHome, List: StudioList, Basket: StudioBasket, Checkout: StudioCheckout, Product: StudioProduct })
