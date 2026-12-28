import { bySize } from "@/lib/catalogue"
import { isAvailable, type Product, type Variant } from "@/lib/medusa"

export type Choosable = Pick<Product, "variants" | "options">
/** `instead` names what else would change with it: a pack that is only sold in another size, for example. */
export type Choice = { value: string; variant: string; selected: boolean; available: boolean; instead?: string }
export type ChoiceGroup = { title: string | null; chosen?: string; values: Choice[] }

const sellable = (v: Variant) => Boolean(v.calculated_price) && isAvailable(v)
/** The variant asked for, or else the first one that can be bought. */
export const pick = (variants: Variant[], id?: string): Variant | undefined => variants.find((v) => v.id === id) ?? variants.find(sellable) ?? variants[0]

/**
 * One group of buttons for each option (size, colour). Each button leads to the variant that has that
 * value and keeps as much of the present choice as it can, so no button leads nowhere.
 */
export function choices(p: Choosable, current: Variant | undefined): ChoiceGroup[] {
  if (p.variants.length < 2) return []
  const of = (v: Variant, option: string) => v.options?.find((o) => o.option_id === option)?.value
  const now = p.variants.find((v) => v.id === current?.id)
  const options = (p.options ?? []).filter((o) => new Set(p.variants.map((v) => of(v, o.id))).size > 1)
  // Two variants that no option tells apart could not both be reached by options, so list them by name.
  const keys = new Set(p.variants.map((v) => JSON.stringify(options.map((o) => of(v, o.id)))))
  if (!options.length || keys.size < p.variants.length)
    return [{ title: null, chosen: now?.title, values: p.variants.map((v) => ({ value: v.title, variant: v.id, selected: v.id === now?.id, available: sellable(v) })) }]
  return options.map((o) => {
    const others = options.filter((x) => x.id !== o.id)
    // Sizes from small to large, unless somebody set an order in Medusa. Anything else in the order of the variants: Medusa gives an option's own values in no fixed order.
    const all = [...new Set(p.variants.map((v) => of(v, o.id)))].flatMap((value) => (value === undefined ? [] : [{ value }]))
    const used = (p.variants.some((v) => v.variant_rank) ? all : bySize(all)).map((x) => x.value)
    return {
      title: o.title, chosen: now && of(now, o.id),
      values: used.flatMap((value) => {
        const scored = p.variants.filter((v) => of(v, o.id) === value)
          .map((v) => ({ v, score: others.filter((x) => now && of(v, x.id) === of(now, x.id)).length * 2 + Number(sellable(v)) }))
        const best = scored.sort((a, b) => b.score - a.score)[0]
        if (!best) return []
        const instead = now ? others.filter((x) => of(best.v, x.id) !== of(now, x.id)).map((x) => of(best.v, x.id)).filter(Boolean).join(", ") : ""
        return [{ value, variant: best.v.id, selected: now !== undefined && of(now, o.id) === value, available: sellable(best.v), ...(instead ? { instead } : {}) }]
      }),
    }
  })
}
