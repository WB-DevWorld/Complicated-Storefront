import { specificationsOf, specificationValue } from "./catalogue"
import type { Product } from "./medusa"

/** The PIM sends its choice in the words of the shop's first language. */
export const NEW_WORDS = ["new", "neuf"]
const REPAIRED = /^(?:refurbished|reconditionn)/i

/**
 * What state goods are in when they are not new, in the PIM's words, and as search engines call it. Undefined for new goods and where nobody said.
 * Goods whose pack was opened count as used there, as in the Commerce Bridge's list for Google. So does a word that isn't known here: never new by mistake.
 */
export function stateOf(p: Pick<Product, "metadata">): { said: string; schema: "RefurbishedCondition" | "UsedCondition" } | undefined {
  const fact = specificationsOf(p).find((s) => s.code === "condition"), said = fact && specificationValue(fact).trim()
  if (!said || NEW_WORDS.includes(said.toLowerCase())) return
  return { said, schema: REPAIRED.test(said) ? "RefurbishedCondition" : "UsedCondition" }
}
/** Whether somebody said that it is new. Nobody having said it is not the same. */
export const saidNew = (p: Pick<Product, "metadata">) => specificationsOf(p).some((s) => s.code === "condition" && NEW_WORDS.includes(specificationValue(s).trim().toLowerCase()))
