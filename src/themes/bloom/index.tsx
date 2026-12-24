import { theme } from "../contract"
import { BloomProduct } from "./product"
import settings from "./settings"

/** The theme "bloom". Its frame, home page, lists and stylesheet still stand in src/components/designs, until the contract takes those over. */
export default theme({ settings, Product: BloomProduct })
