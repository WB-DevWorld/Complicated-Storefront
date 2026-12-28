/** Words that say what kind of company it is, or nothing. */
const EMPTY = new Set(["ltd", "limited", "llc", "plc", "inc", "co", "company", "ent", "enterprise", "enterprises", "ventures", "venture", "gh", "ghana", "the", "and", "of", "mr", "mrs", "ms", "miss", "dr"])
const wordsOf = (name: string) => new Set(name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !EMPTY.has(w)))

/**
 * Whether the name on an account is surely one of the business's names: every word that means something in the shorter
 * one is in the other, and there are two of them, or it is all there is of both. When in doubt no: then a person looks.
 */
export function sameName(there: string, ours: (string | null)[]): boolean {
  const a = wordsOf(there)
  return ours.some((name) => {
    const b = wordsOf(name ?? ""), [less, more] = a.size <= b.size ? [a, b] : [b, a]
    return less.size > 0 && [...less].every((w) => more.has(w)) && (less.size > 1 || more.size === 1)
  })
}
