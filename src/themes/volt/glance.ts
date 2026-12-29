import type { ProductFacts } from "@/commerce/product"

/** Longer than this, a name or a value doesn't fit a tile. */
const BRIEF = 28, /** Fewer look like a mistake. */ LEAST = 3
/** These stand beside the name already. */
const SAID = /^(brand|marque|sku|product code|manufacturer|fabricant|model|mod[eè]le)$/i

/** A product that comes in one size only still has "Size: One" in its record. That tells a buyer nothing. */
export const saysNothing = ({ name, value }: { name: string; value: string }) => /^(size|taille|title)$/i.test(name) && /^(one|one size|default|default title|standard|unique|taille unique)$/i.test(value.trim())

/** The first specifications short enough for a tile. None when there are too few of them. */
export function glanceOf(specs: ProductFacts["specs"], most: number) {
  const short = specs.flatMap((g) => g.specs).filter((s) => s.name.length <= BRIEF && s.value.length <= BRIEF && !SAID.test(s.name)).slice(0, most)
  return short.length < LEAST ? [] : short
}
/** What a card's small table can add: nothing empty, and nothing the card says already in one of `told`. */
export const worthSaying = <S extends { name: string; value: string }>(specs: S[], told: (string | null | undefined)[]) => specs.filter((s) => !saysNothing(s) && !told.some((x) => x?.trim().toLowerCase() === s.value.trim().toLowerCase()))
