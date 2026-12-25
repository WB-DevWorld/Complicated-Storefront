/**
 * Finds products by the words a customer types. Medusa's own search needs every word exactly as it is
 * written, and does not know the brand or the PIM's facts, so the shop also looks through its own index.
 */
/** What can be searched of one product. `codes` are matched whole, the rest word by word. */
export type Words = { name: string[]; brand: string[]; more: string[]; codes: string[] }
type Texts = { name: (string | null | undefined)[]; brand?: string | null; more: (string | null | undefined)[]; codes: (string | null | undefined)[] }

const MOST_WORDS = 10
/** Small words, and words about shopping, that say nothing about the product. */
const SMALL = new Set("a an the and or of for in on with to de du des la le les l d et ou pour en avec un une price prices cost buy cheap sale online prix acheter vendre cher".split(" "))

const bare = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
/** "20L" and "20 L" are the same two words. */
export const split = (s: string) => bare(s).match(/\p{L}+|\p{N}+/gu) ?? []
/** A product code without its spaces and signs, as people often type it. */
export const code = (s: string) => bare(s).replace(/[^\p{L}\p{N}]/gu, "")
/** One of something and many of it are the same word. */
const one = (w: string) => (w.length < 4 || w.endsWith("ss") ? w : w.replace(/ies$/, "y").replace(/(x|ch|sh|ss)es$/, "$1").replace(/s$/, ""))

const all = (list: (string | null | undefined)[]) => [...new Set(list.flatMap((x) => (x ? split(x) : [])))]
export const wordsOf = (t: Texts): Words => ({ name: all(t.name), brand: all([t.brand]), more: all(t.more), codes: t.codes.flatMap((c) => (c && code(c)) || []) })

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

/** How well a word of a product answers a word typed: 0 is not at all, 1 is the same word. */
function direct(typed: string, word: string): number {
  if (typed === word) return 1
  if (/^\p{N}/u.test(typed)) return 0
  if (one(typed) === one(word)) return 0.95
  if (typed.length >= 3 && word.startsWith(one(typed))) return 0.8
  return typed.length >= 4 && word.includes(typed) ? 0.4 : 0
}
function misspelt(typed: string, word: string): number {
  if (typed.length < 5 || /^\p{N}/u.test(typed) || typed[0] !== word[0]) return 0
  return near(one(typed), one(word), typed.length >= 8 ? 2 : 1) ? 0.5 : 0
}

/** Every word of a list of products. Kept for as long as the list itself, because collecting them is half the work of a search. */
const wordsIn = new WeakMap<object, Set<string>>()
function everyWord(items: { words: Words }[]) {
  const had = wordsIn.get(items)
  if (had) return had
  const all = new Set<string>()
  for (const { words: w } of items) for (const some of [w.name, w.brand, w.more]) for (const x of some) all.add(x)
  wordsIn.set(items, all)
  return all
}

export type Found<T> = { list: T[]; /** Nothing has every word: these have most of them. */ partly: boolean }
/** The products that answer what was typed, the best first. A list must not change after its first search: make a new one. */
export function find<T extends { words: Words }>(items: T[], typed: string): Found<T> {
  const every = [...new Set(bare(typed.slice(0, 200)).match(/[\p{L}\p{N}]+/gu) ?? [])], telling = every.filter((w) => !SMALL.has(w))
  const wanted = (telling.length ? telling : every).slice(0, MOST_WORDS), whole = code(typed)
  if (!wanted.length) return { list: [], partly: false }
  const known = everyWord(items)
  const best = (from: string[], w: Map<string, number>) => from.reduce((m, x) => Math.max(m, w.get(x) ?? 0), 0)
  // For each word typed, how well each product answers it. "50l" is one word: it needs its 50 and its l.
  const answers = wanted.map((word) => {
    const parts = split(word).map((t) => {
      const score = (how: typeof direct) => new Map([...known].flatMap((w) => { const s = how(t, w); return s ? [[w, s] as const] : [] }))
      const exact = score(direct)
      // Spelling is only forgiven when nobody sells anything by that word.
      return exact.size ? exact : score(misspelt)
    })
    const per = items.map(({ words: { name, brand, more } }) => {
      const each = parts.map((w) => Math.max(best(name, w) * 3, best(brand, w) * 3, best(more, w)))
      return each.every(Boolean) ? each.reduce((a, b) => a + b, 0) / each.length : 0
    })
    // A word that few products have says more than one that many have, and a bare number says little.
    const met = per.filter(Boolean).length
    return { per, weight: met ? Math.log(1 + items.length / met) * (/^\p{N}+$/u.test(word) ? 0.5 : 1) : 0 }
  })
  const scored = items.map((item, i) => {
    const byCode = whole.length >= 3 && item.words.codes.includes(whole)
    return { item, all: byCode || answers.every((a) => a.per[i]), gain: answers.reduce((n, a) => n + (a.per[i] ? a.weight : 0), 0), score: answers.reduce((n, a) => n + a.per[i]! * a.weight, byCode ? 1000 : 0) }
  })
  const ranked = (list: typeof scored) => list.sort((a, b) => b.score - a.score).map((x) => x.item)
  const full = scored.filter((x) => x.all)
  if (full.length) return { list: ranked(full), partly: false }
  // Words that no product has at all ("price", "ghana") are passed over. Of the rest, most must be there.
  const most = scored.reduce((m, x) => Math.max(m, x.gain), 0), total = answers.reduce((n, a) => n + a.weight, 0)
  const said = answers.some((a, i) => a.weight && !/^\p{N}+$/u.test(wanted[i]!))
  if (!said || most < total / 2) return { list: [], partly: false }
  return { list: ranked(scored.filter((x) => x.gain >= most * 0.75)), partly: true }
}
