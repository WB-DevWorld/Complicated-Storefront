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
  volt: { kind: true, second: true }, folio: {}, clay: { kind: true, second: true }, atlas: { second: true, facts: true },
}
export const cardOf = (design: Design): CardLook => looks[design]

/** Designs whose rows of products slide, with arrows on a wide screen. In the others a row is a row, and shows what fits. */
const SLIDE: readonly Design[] = ["studio", "bloom", "volt", "folio", "clay", "atlas"]
export const slides = (design: Design) => SLIDE.includes(design)
