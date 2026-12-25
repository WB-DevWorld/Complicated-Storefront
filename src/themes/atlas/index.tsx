import { theme } from "../contract"
import { AtlasHome } from "./home"
import { AtlasProduct } from "./product"
import settings from "./settings"

/** The theme "atlas". Its frame and the top of a category are still registered in src/components/designs, until the contract takes those over. */
export default theme({ settings, Home: AtlasHome, Product: AtlasProduct })
