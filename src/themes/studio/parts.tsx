import type { Parts } from "../contract"
import { Pieces } from "./card"
import { StudioStories } from "./stories"

/** What the furniture design draws on pages that every theme shares. It loads none of the theme's pages. */
const parts: Parts = { Stories: StudioStories, Products: Pieces, many: 10 }
export default parts
