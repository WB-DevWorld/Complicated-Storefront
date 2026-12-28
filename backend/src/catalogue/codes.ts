import { z } from "zod"

/**
 * What can be said about a product today: only what no offer can do without. The PIM's list of details is the one list
 * (docs/decisions/every-kind-of-product.md). Which of them the editor asks an outside business is decided after the trial
 * with twenty real products, and is then a line here with the PIM's own code.
 */
const line = (most: number) => z.string().regex(/^[^\p{Cc}]*$/u).transform((x) => x.trim().replace(/\s+/g, " ")).pipe(z.string().min(1).max(most))
export const CODES = {
  name: { of: "product", spoken: true, is: line(150), wrong: "The name has 150 letters at most, on one line" },
  description: { of: "product", spoken: true, is: z.string().trim().min(1).max(5000), wrong: "The description has 5,000 letters at most" },
  brand: { of: "product", spoken: false, is: line(80), wrong: "The brand has 80 letters at most, on one line" },
  /** The first is the one in lists. Numbers of pictures that the dashboard keeps. */
  pictures: { of: "product", spoken: false, is: z.array(z.string().regex(/^[0-9a-f]{64}$/)).min(1).max(12), wrong: "An offer has 12 pictures at most, uploaded first" },
  /** What sets a version apart: "Red, M". */
  choice: { of: "version", spoken: true, is: line(80), wrong: "The name of a version has 80 letters at most, on one line" },
  barcode: { of: "version", spoken: false, is: z.string().trim().refine(isBarcode), wrong: "This barcode is wrong. Type the 8, 12, 13 or 14 digits under the bars, or leave it empty" },
} as const satisfies Record<string, { of: "product" | "version"; spoken: boolean; is: z.ZodType; wrong: string }>
export type Code = keyof typeof CODES

/** The last digit of a GTIN is worked out from the others. */
export function isBarcode(x: string) {
  if (!/^(\d{8}|\d{12,14})$/.test(x)) return false
  const sum = [...x].reverse().slice(1).reduce((s, d, i) => s + Number(d) * (i % 2 ? 1 : 3), 0)
  return (10 - (sum % 10)) % 10 === Number(x.at(-1))
}
