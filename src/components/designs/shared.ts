import type { Design } from "@/settings/brand"

/**
 * What a design's product cards show beyond the picture, the name and the price. Where things stand is the
 * stylesheet's business. It is apart from index.ts because the cards themselves read it.
 */
export type CardLook = {
  /** The stock, a box for how many beside the button, and the product code. */
  full?: boolean
  /** The category under the name. */
  kind?: boolean
  /** Another picture while a mouse is over the card. */
  second?: boolean
}
const looks: Record<Design, CardLook> = {
  market: { full: true }, studio: { kind: true, second: true }, bloom: { kind: true, second: true },
  volt: { kind: true, second: true }, folio: {}, clay: { kind: true, second: true },
}
export const cardOf = (design: Design): CardLook => looks[design]
