import { isAvailable, type Product, type Variant } from "@/lib/medusa"

type Chosen = { option_id?: string | null; value: string }
export type Choosable = Pick<Product, "variants"> & { options?: { id: string; title: string; values?: { value: string }[] }[]; variants: (Variant & { options?: Chosen[] })[] }
export type Choice = { value: string; variant: string; selected: boolean; available: boolean }
export type ChoiceGroup = { title: string | null; chosen?: string; values: Choice[] }

const sellable = (v: Variant) => Boolean(v.calculated_price) && isAvailable(v)
/** The variant asked for, or else the first one that can be bought. */
export const pick = <V extends Variant>(variants: V[], id?: string): V | undefined => variants.find((v) => v.id === id) ?? variants.find(sellable) ?? variants[0]

/**
 * One group of buttons for each option (size, colour). Each button leads to the variant that has that
 * value and keeps as much of the present choice as it can, so no button leads nowhere.
 */
export function choices(p: Choosable, current: Variant | undefined): ChoiceGroup[] {
  if (p.variants.length < 2) return []
  const of = (v: Choosable["variants"][number], option: string) => v.options?.find((o) => o.option_id === option)?.value
  const now = p.variants.find((v) => v.id === current?.id)
  const options = (p.options ?? []).filter((o) => new Set(p.variants.map((v) => of(v, o.id))).size > 1)
  // Two variants that no option tells apart could not both be reached by options, so list them by name.
  const keys = new Set(p.variants.map((v) => JSON.stringify(options.map((o) => of(v, o.id)))))
  if (!options.length || keys.size < p.variants.length)
    return [{ title: null, chosen: now?.title, values: p.variants.map((v) => ({ value: v.title, variant: v.id, selected: v.id === now?.id, available: sellable(v) })) }]
  return options.map((o) => {
    const others = options.filter((x) => x.id !== o.id)
    const used = [...new Set([...(o.values ?? []).map((x) => x.value), ...p.variants.map((v) => of(v, o.id))])]
    return {
      title: o.title, chosen: now && of(now, o.id),
      values: used.flatMap((value) => {
        const scored = p.variants.filter((v) => value !== undefined && of(v, o.id) === value)
          .map((v) => ({ v, score: others.filter((x) => now && of(v, x.id) === of(now, x.id)).length * 2 + Number(sellable(v)) }))
        const best = scored.sort((a, b) => b.score - a.score)[0]
        return value !== undefined && best ? [{ value, variant: best.v.id, selected: now !== undefined && of(now, o.id) === value, available: sellable(best.v) }] : []
      }),
    }
  })
}
