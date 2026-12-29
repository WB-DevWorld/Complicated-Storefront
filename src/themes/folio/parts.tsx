import type { Parts } from "../contract"
import { Covers } from "./card"

/**
 * What pages that all themes share take from Folio: its card, and on a page of the staff's as many products in a row, and
 * as many categories with one, as on the bookshop's own front page.
 */
export default { Products: Covers, many: 10, rails: 9 } satisfies Parts
