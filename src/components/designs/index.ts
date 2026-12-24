import type { Storefront } from "@/lib/config"
import type { Design } from "@/settings/brand"
import { BloomHeader } from "./bloom-header"
import { BloomHome } from "./bloom-home"
import { Dock, Footer, Header } from "../header"

/**
 * The parts of the frame a design may draw in its own way. What it leaves out is the usual part, so
 * most of a design is its stylesheet, <name>.css beside this file, with every rule under
 * [data-design="<name>"]. How to add one: docs/architecture/DESIGNS.md.
 */
const usual = { Header, Footer, Dock }
type Parts = typeof usual

const own: Record<Design, Partial<Parts>> = { market: {}, studio: {}, bloom: { Header: BloomHeader }, volt: {}, folio: {}, clay: {} }

export const partsOf = (shop: Storefront): Parts => ({ ...usual, ...own[shop.brand.design] })

/** A design may draw the whole home page, with the parts staff arranged in it. The others share the usual one. */
const homes: Partial<Record<Design, typeof BloomHome>> = { bloom: BloomHome }
export const homeOf = (shop: Storefront) => homes[shop.brand.design]
