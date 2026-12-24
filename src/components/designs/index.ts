import type { Storefront } from "@/lib/config"
import type { Design } from "@/settings/brand"
import { Dock, Footer, Header } from "../header"
import { Header as ClayHeader } from "./clay"

/**
 * The parts of the frame a design may draw in its own way. What it leaves out is the usual part, so
 * most of a design is its stylesheet, <name>.css beside this file, with every rule under
 * [data-design="<name>"]. How to add one: docs/architecture/DESIGNS.md.
 */
const usual = { Header, Footer, Dock }
type Parts = typeof usual

const own: Record<Design, Partial<Parts>> = { market: {}, studio: {}, bloom: {}, volt: {}, folio: {}, clay: { Header: ClayHeader } }

export const partsOf = (shop: Storefront): Parts => ({ ...usual, ...own[shop.brand.design] })
