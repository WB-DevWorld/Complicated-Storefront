import type { Design } from "@/settings/brand"

/**
 * What a design chooses in the parts all designs share. Where things stand and how they look is the
 * stylesheet's business. It is apart from index.ts because the shared parts themselves read it.
 */
/** What product cards show beyond the picture, the name and the price. */
export type CardLook = {
  /** The stock, a box for how many beside the button, and the product code. */
  full?: boolean
  /** A few facts under the price while a mouse or the keyboard is on the card: its choices and its first specifications. */
  facts?: boolean
  /** The category under the name. */
  kind?: boolean
  /** Another picture while a mouse is over the card. */
  second?: boolean
}
const looks: Record<Design, CardLook> = {
  market: { full: true, facts: true }, studio: { kind: true, second: true }, bloom: { kind: true, second: true },
  volt: { kind: true, second: true }, folio: {}, clay: { kind: true, second: true }, atlas: { second: true },
}
export const cardOf = (design: Design): CardLook => looks[design]

export type ListLook = {
  /** Filters above the list, each opening on its own, instead of beside it. */
  above?: boolean
  /** Filter groups start closed, unless something in them is chosen. */
  folded?: boolean
  /** The categories below a category each with a picture and a count. */
  pictured?: boolean
  /** The page's name stands in the bar above the products. */
  titled?: boolean
  /** The words about the list, and its brands, come after it. */
  after?: boolean
  /** How many in a row a shopper may choose on a wide screen. */
  columns: readonly number[]
}
const lists: Record<Design, ListLook> = {
  market: { pictured: true, titled: true, after: true, columns: [2, 3, 4] }, studio: { after: true, columns: [2, 3, 4] }, bloom: { after: true, columns: [2, 3, 4] },
  volt: { after: true, columns: [3, 4] }, folio: { folded: true, after: true, columns: [3, 4] }, clay: { above: true, folded: true, pictured: true, columns: [3, 4] }, atlas: { pictured: true, after: true, columns: [2, 3, 4] },
}
export const listOf = (design: Design): ListLook => lists[design]

export type PageLook = {
  /** Description, specifications and files under the picture and the price, as wide as the page, instead of beside the picture. */
  below?: boolean
  /** With `below`: the description and a short table of facts stand under the picture, where there is room beside a long column of delivery and opening hours. */
  tucked?: boolean
  /** They fold: all start closed, or some start open. Or each opens in a panel from the side, by a list above the buying form. */
  folded?: "all" | "some" | "panels"
  /** The short facts staff wrote for the home page, under the buying form too. */
  promises?: boolean
  /** A row of links to them above the picture. */
  jump?: boolean
}
const pages: Record<Design, PageLook> = {
  market: { below: true, tucked: true, promises: true }, studio: { below: true }, bloom: { folded: "panels" }, volt: { below: true, jump: true }, folio: { folded: "all" }, clay: {}, atlas: { below: true, jump: true },
}
export const pageOf = (design: Design): PageLook => pages[design]

/** Designs whose rows of products slide, with arrows on a wide screen. In the others a row is a row, and shows what fits. */
const SLIDE: readonly Design[] = ["studio", "bloom", "volt", "folio", "clay", "atlas"]
export const slides = (design: Design) => SLIDE.includes(design)
