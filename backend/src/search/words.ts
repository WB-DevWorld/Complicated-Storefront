/**
 * How a typed word meets a word of a product. The rules are those of the shop's own search (src/lib/find.ts in the
 * shop), so that people find the same thing in both, and tests/search.test.ts fails when the two differ.
 */
/** Small words, and words about shopping, that say nothing about the product. */
export const SMALL = new Set("a an the and or of for in on with to de du des la le les l d et ou pour en avec un une price prices cost buy cheap sale online prix acheter vendre cher".split(" "))
const MOST_WORDS = 10
const bare = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
/** "20L" and "20 L" are the same two words. */
export const split = (s: string) => bare(s).match(/\p{L}+|\p{N}+/gu) ?? []
/** A product code without its spaces and signs, as people often type it. */
export const code = (s: string) => bare(s).replace(/[^\p{L}\p{N}]/gu, "")
/** One of something and many of it are the same word. */
export const one = (w: string) => (w.length < 4 || w.endsWith("ss") ? w : w.replace(/ies$/, "y").replace(/(x|ch|sh|ss)es$/, "$1").replace(/s$/, ""))

/** Whether two words differ by no more than `most` letters added, lost, changed or swapped. */
export function near(a: string, b: string, most: number): boolean {
  if (Math.abs(a.length - b.length) > most) return false
  let before: number[] = [], last = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1]
      row[j] = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (same ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j]!, before[j - 2]! + 1)
    }
    before = last; last = row
  }
  return last[b.length]! <= most
}
/** Whether a typed word is a slip for this one. */
export const slip = (typed: string, word: string) => typed.length >= 5 && typed[0] === word[0] && near(one(typed), word, typed.length >= 8 ? 2 : 1)

const isNumber = (w: string) => /^\p{N}/u.test(w)
/** The words typed that say something about a product, each once, and numbers apart from letters. */
export function telling(typed: string): string[] {
  const every = [...new Set(bare(typed.slice(0, 200)).match(/[\p{L}\p{N}]+/gu) ?? [])], some = every.filter((w) => !SMALL.has(w))
  return [...new Set((some.length ? some : every).slice(0, MOST_WORDS).flatMap(split))]
}

/** What a product says, for Postgres: its name and brand weigh most, then its codes, then its facts and categories. */
export function vectorOf(g: { title: string; brand?: string | null | undefined; codes: string[]; more: string[] }): { vector: string; words: string[] } {
  const weights = new Map<string, string>()
  // The heaviest first, so that a word keeps the best place it has.
  const add = (list: string[], weight: string) => { for (const w of list) if (w.length <= 60 && !weights.has(w)) weights.set(w, weight) }
  add([g.title, g.brand ?? ""].flatMap(split).map(one), "A")
  // Marked, because a code only counts whole: "ley" must not find LEY-20.
  add(g.codes.map(code).filter((c) => c.length >= 3).map((c) => `#${c}`), "B")
  add(g.more.flatMap(split).map(one), "C")
  // Only letters, numbers and that mark are left, so nothing can close the quotes.
  return { vector: [...weights].slice(0, 500).map(([w, weight], i) => `'${w}':${i + 1}${weight}`).join(" "), words: [...weights.keys()].filter((w) => !isNumber(w) && w.length >= 4 && !w.startsWith("#")) }
}

/** One typed word as Postgres looks for it: the word itself, or anything that begins with it. The word itself counts twice, so "tap" comes before "tape". */
export const termOf = (w: string) => { const o = one(w); return isNumber(w) || w.length < 3 ? `'${w}'` : `('${o}' | '${o}':*)` }
/** All of these words, or the whole as a code: "ley 20" and "ley20". */
export function queryOf(words: string[], typed: string, between: "&" | "|" = "&"): string {
  const whole = code(typed.slice(0, 200)), terms = words.map(termOf).join(` ${between} `)
  return whole.length >= 3 && whole.length < 60 ? `(${terms}) | '#${whole}'` : terms
}
