import type { GoodsReport } from "../goods"

/** What the pages about what sells say, for a shop's staff and for the people of a business. */
export const pieces = (x: number) => (x === 1 ? "1 piece" : `${new Intl.NumberFormat("en").format(x)} pieces`)
export const STOCK = { all: ["In stock", "on"], some: ["Partly sold out", "part"], none: ["Sold out", "bad"] } as const
export const WHY: Record<GoodsReport["doubts"][number]["why"], (kinds: string[]) => string> = {
  none: () => "It is on sale and has no variant, so nobody can buy it",
  place: (k) => `Stock is counted, but no number was ever entered where this shop sells from: ${k.join(", ")}`,
  never: (k) => `Counted, and never in stock in all the time we looked: ${k.join(", ")}`,
  mixed: (k) => `Some variants are counted and these are not, so they never sell out: ${k.join(", ")}`,
}
