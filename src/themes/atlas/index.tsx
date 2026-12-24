import { theme } from "../contract"
import { AtlasProduct } from "./product"
import { settings } from "./settings"

/** The theme "atlas". Its frame, home page and lists are still registered in src/components/designs, until the contract takes those over. */
export default theme({ settings, Product: AtlasProduct })
