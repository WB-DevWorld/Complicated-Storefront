import { piecesIn } from "@/components/catalogue/facts"
import { specificationsOf, specificationValue } from "@/lib/catalogue"
import type { Product, Variant } from "@/lib/medusa"
import { measures } from "@/lib/sizes"

/** The PIM's codes for what is inside, the first one given counts. The Commerce Bridge's list for Google goes by the same three. */
const INSIDE = ["net_amount", "net_volume", "net_weight"]
/**
 * The same three as choices of a product, where only their name arrives. Nothing wider: "Size: 20 L" is also a kettle,
 * and "Weight" is also a drill, and nobody buys those by the litre or the kilo.
 */
const CHOICE = /^(?:amount inside|net (?:amount|volume|weight)|(?:volume|poids|contenu) net|quantité nette)$/i
/** Left out: gallons and pounds, which are not the same everywhere. */
const PARTS: Record<string, ["l" | "kg", number]> = { L: ["l", 1], ml: ["l", 0.001], kg: ["kg", 1], g: ["kg", 0.001] }
/** Up to this much in the largest one, everything is priced by 100 ml or 100 g, as on a bottle of perfume. */
const SMALL = 0.25

type Amount = { of: "l" | "kg"; much: number }
/** Undefined unless the text is one plain amount. "2 x 5 L" or "4 L or 1 gallon" would give a price that is not true. */
function amountIn(text: string): Amount | undefined {
  const [found, another] = measures(text), [much, unit] = found?.split(" ") ?? []
  const part = PARTS[unit ?? ""]
  return part && !another && /^[\d.,]+\s*[a-z]+$/i.test(text.trim()) ? { of: part[0], much: Number(much) * part[1] } : undefined
}
function inside(p: Product, v: Variant): Amount | undefined {
  // What the customer chooses is never among the product's details, and is the nearer answer.
  const chosen = v.options?.find((o) => CHOICE.test(p.options?.find((x) => x.id === o.option_id)?.title.trim() ?? ""))
  if (chosen) return amountIn(chosen.value)
  const facts = specificationsOf(p), code = INSIDE.find((c) => facts.some((f) => f.code === c)), said = facts.filter((f) => f.code === code)
  return code && said.length === 1 ? amountIn(specificationValue(said[0]!)) : undefined
}

export type Per = "perLitre" | "perKilo" | "per100ml" | "per100g"
/**
 * What a litre, a kilo, 100 ml or 100 g costs, so that sizes can be compared. All sizes of a product are priced by the same amount.
 * Undefined when the amount isn't known for certain, or when the price already is that of exactly so much.
 */
export function unitPrice(p: Product, v: Variant | undefined, price: number): { amount: number; per: Per } | undefined {
  const own = v && inside(p, v)
  if (!own) return
  const small = Math.max(...p.variants.map((x) => { const a = inside(p, x); return a?.of === own.of ? a.much : 0 })) <= SMALL
  const units = own.much * (piecesIn(v) ?? 1) / (small ? 0.1 : 1)
  if (Math.abs(units - 1) < 1e-9) return
  return { amount: price / units, per: own.of === "l" ? (small ? "per100ml" : "perLitre") : small ? "per100g" : "perKilo" }
}
