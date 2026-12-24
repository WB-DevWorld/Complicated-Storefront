import type { Design } from "@/settings/brand"

/**
 * Designs whose product cards also show the stock, the product code and a box for how many.
 * It stands apart from index.ts because the cards themselves read it.
 */
const FULL: readonly Design[] = ["market"]
export const fullCard = (design: Design) => FULL.includes(design)
