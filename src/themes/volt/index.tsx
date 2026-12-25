import { theme } from "../contract"
import { VoltProduct } from "./product"
import settings from "./settings"

/** The theme "volt". Its frame, home page, lists and stylesheet still stand in src/components/designs, until the contract takes those over. */
export default theme({ settings, Product: VoltProduct })
