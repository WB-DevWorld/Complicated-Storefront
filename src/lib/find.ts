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
function direct(typed: string, word: string, many = one(word)): number {
  if (typed === word) return 1
  if (/^\p{N}/u.test(typed)) return 0
  if (one(typed) === many) return 0.95
  if (typed.length >= 3 && word.startsWith(one(typed))) return 0.8
  return typed.length >= 4 && word.includes(typed) ? 0.4 : 0
}
function misspelt(typed: string, word: string, many = one(word)): number {
  if (typed.length < 5 || /^\p{N}/u.test(typed) || typed[0] !== word[0]) return 0
  return near(one(typed), many, typed.length >= 8 ? 2 : 1) ? 0.5 : 0
}

/** The words typed that say something about a product. */
function telling(typed: string) {
  const every = [...new Set(bare(typed.slice(0, 200)).match(/[\p{L}\p{N}]+/gu) ?? [])], some = every.filter((w) => !SMALL.has(w))
  return (some.length ? some : every).slice(0, MOST_WORDS)
}
type Has = { words: Words }
/** For each product, how well it answers all of these. What stands in the name or the brand counts most. */
function answering(items: Has[], parts: Map<string, number>[]) {
  if (parts.some((w) => !w.size)) return items.map(() => 0)
  const best = (from: string[], w: Map<string, number>) => { let most = 0; for (const x of from) most = Math.max(most, w.get(x) ?? 0); return most }
  return items.map(({ words: { name, brand, more } }) => {
    let sum = 0
    for (const w of parts) {
      const s = Math.max(best(name, w) * 3, best(brand, w) * 3, best(more, w))
      if (!s) return 0
      sum += s
    }
    return sum / parts.length
  })
}

const phrases = new WeakMap<string[][], { word: string; many: string }[][][]>()
/** The groups of words that mean the same, each phrase as its words. Kept too: there may be hundreds. */
function groupsOf(synonyms: string[][]) {
  const had = phrases.get(synonyms) ?? synonyms.map((group) => group.map((p) => telling(p).map((word) => ({ word, many: one(word) }))).filter((p) => p.length))
  phrases.set(synonyms, had)
  return had
}

/** The same search with each phrase of it said as the shop's synonyms say it, for an index that doesn't know them. */
export function inOtherWords(typed: string, synonyms: string[][], most = 10): string[] {
  const wanted = telling(typed), forms = wanted.map(one), others = new Set<string>()
  for (const group of groupsOf(synonyms)) for (const phrase of group) {
    if (!phrase.every((p) => forms.includes(p.many))) continue
    const rest = wanted.filter((_, i) => !phrase.some((p) => p.many === forms[i]))
    for (const other of group) if (other !== phrase) others.add([...other.map((p) => p.word), ...rest].join(" ").slice(0, 200))
  }
  return [...others].slice(0, most)
}

/**
 * What a list of products says: every word with its form for one of them, and for each such form the products that
 * have it, in their order. `much` is 3 for a product with it in the name or the brand and 1 for the rest, as in
 * `answering`. Kept for as long as the list itself, because collecting them is half the work of a search.
 */
type Having = { at: number[]; much: number[] }
type Said = { known: Map<string, string>; having: Map<string, Having> }
const wordsIn = new WeakMap<object, Said>()
function everyWord(items: Has[]) {
  const had = wordsIn.get(items)
  if (had) return had
  const known: Said["known"] = new Map(), having: Said["having"] = new Map()
  items.forEach(({ words: w }, i) => {
    // What weighs most comes first, so a product that is in the list already has its place.
    for (const [some, much] of [[w.name, 3], [w.brand, 3], [w.more, 1]] as const) for (const x of some) {
      let many = known.get(x)
      if (many === undefined) known.set(x, many = one(x))
      let h = having.get(many)
      if (!h) having.set(many, h = { at: [], much: [] })
      if (h.at.at(-1) !== i) { h.at.push(i); h.much.push(much) }
    }
  })
  const said = { known, having }
  wordsIn.set(items, said)
  return said
}
/** The products that have each of these words whole, and how well: what `answering` would say, without a look at the others. */
function withAll(having: Said["having"], words: string[]): Having {
  const lists = words.map((w) => having.get(one(w)))
  if (!lists.length || lists.some((l) => !l)) return { at: [], much: [] }
  const sum = (lists as Having[]).reduce((a, b) => {
    const both: Having = { at: [], much: [] }
    for (let i = 0, j = 0; i < a.at.length && j < b.at.length;) {
      const x = a.at[i]!, y = b.at[j]!
      if (x === y) { both.at.push(x); both.much.push(a.much[i]! + b.much[j]!) }
      if (x <= y) i++
      if (y <= x) j++
    }
    return both
  })
  return { at: sum.at, much: sum.much.map((m) => m / lists.length) }
}

export type Found<T> = { list: T[]; /** Nothing has every word: these have most of them. */ partly: boolean }
/**
 * The products that answer what was typed, the best first. Those that only have a word that means the same
 * (`synonyms`) come after the others. A list must not change after its first search: make a new one.
 */
export function find<T extends Has>(items: T[], typed: string, synonyms: string[][] = []): Found<T> {
  const wanted = telling(typed), whole = code(typed)
  if (!wanted.length) return { list: [], partly: false }
  const { known, having } = everyWord(items)
  const score = (t: string, how: typeof direct) => { const found = new Map<string, number>(); for (const [w, many] of known) { const s = how(t, w, many); if (s) found.set(w, s) } return found }
  // For each word typed, how well each product answers it. "50l" is one word: it needs its 50 and its l.
  const own = wanted.map((word) => {
    let sold = true
    const parts = split(word).map((t) => {
      const exact = score(t, direct)
      if (exact.size) return exact
      // Spelling is only forgiven when nobody sells anything by that word.
      sold = false
      return score(t, misspelt)
    })
    return { word, many: one(word), sold, per: answering(items, parts) }
  })
  // Where typed words are a phrase of a group, a product with another phrase of that group answers them too.
  const lent: (Float64Array | undefined)[] = wanted.map(() => undefined)
  const says = (at: number, { word, many }: { word: string; many: string }) => { const w = own[at]!; return w.many === many || (!w.sold && misspelt(w.word, word, many) > 0) }
  for (const group of groupsOf(synonyms)) {
    // Whole words only: a faucet is a tap, and never a tape. Each phrase is looked up once, however many of its group were typed.
    const looked = new Map<(typeof group)[number], Having>()
    const has = (p: (typeof group)[number]) => { const h = looked.get(p) ?? withAll(having, p.flatMap((w) => split(w.word))); looked.set(p, h); return h }
    for (const phrase of group) for (let at = 0; at + phrase.length <= wanted.length; at++) {
      if (!phrase.every((w, i) => says(at + i, w))) continue
      for (const other of group) {
        const h = other === phrase ? null : has(other)
        if (h?.at.length) for (let k = at; k < at + phrase.length; k++) {
          const into = lent[k] ??= new Float64Array(items.length)
          for (let n = 0; n < h.at.length; n++) into[h.at[n]!] = Math.max(into[h.at[n]!]!, h.much[n]! / 2)
        }
      }
    }
  }
  const answers = own.map(({ word, per: direct }, at) => {
    const more = lent[at], per = more ? direct.map((s, i) => s || more[i]!) : direct
    // A word that few products have says more than one that many have, and a bare number says little.
    const met = per.filter(Boolean).length
    return { per, weight: met ? Math.log(1 + items.length / met) * (/^\p{N}+$/u.test(word) ? 0.5 : 1) : 0 }
  })
  const scored = items.map((item, i) => {
    const byCode = whole.length >= 3 && item.words.codes.includes(whole)
    return { item, all: byCode || answers.every((a) => a.per[i]), borrowed: !byCode && own.some((w, at) => !w.per[i] && lent[at]?.[i]), gain: answers.reduce((n, a) => n + (a.per[i] ? a.weight : 0), 0), score: answers.reduce((n, a) => n + a.per[i]! * a.weight, byCode ? 1000 : 0) }
  })
  const ranked = (list: typeof scored) => list.sort((a, b) => Number(a.borrowed) - Number(b.borrowed) || b.score - a.score).map((x) => x.item)
  const full = scored.filter((x) => x.all)
  if (full.length) return { list: ranked(full), partly: false }
  // Words that no product has at all ("price", "ghana") are passed over. Of the rest, most must be there.
  const most = scored.reduce((m, x) => Math.max(m, x.gain), 0), total = answers.reduce((n, a) => n + a.weight, 0)
  const said = answers.some((a, i) => a.weight && !/^\p{N}+$/u.test(wanted[i]!))
  if (!said || most < total / 2) return { list: [], partly: false }
  return { list: ranked(scored.filter((x) => x.gain >= most * 0.75)), partly: true }
}

const MOST_MEANT = 3, MOST_GUESSED = 5
/**
 * For a search that found nothing: what the customer may have meant, the likeliest first. It forgives more
 * than `find`, so a page only asks. Each one does find something, and is made of words that products have.
 * A whole sentence is no slip, so nothing is guessed for it.
 */
export function meant(items: Has[], typed: string, synonyms: string[][] = []): string[] {
  const { known } = everyWord(items), wanted = telling(typed)
  if (wanted.length > MOST_GUESSED) return []
  const choices = wanted.map((typed) => {
    if (find(items, typed, synonyms).list.length) return [typed]
    const word = one(typed)
    if (word.length < 4 || /\p{N}/u.test(word)) return []
    const close = new Map<string, { slips: number; count: number }>()
    for (const [w, many] of known) {
      if (many.length < 3 || /\p{N}/u.test(many)) continue
      const most = word.length >= 8 || (word.length >= 5 && word[0] === w[0]) ? 2 : 1
      const slips = [1, 2].find((n) => n <= most && near(word, many, n))
      if (slips) close.set(w, { slips: slips * 2 + Number(word[0] !== w[0]), count: 0 })
    }
    if (close.size > 1) for (const { words: { name, brand, more } } of items) for (const list of [name, brand, more]) for (const w of list) { const c = close.get(w); if (c) c.count++ }
    const best = [...close].sort(([a, x], [b, y]) => x.slips - y.slips || y.count - x.count || a.localeCompare(b)).map(([w]) => w)
    return best.filter((w, i) => best.findIndex((x) => one(x) === one(w)) === i).slice(0, MOST_MEANT)
  })
  const guesses = Array.from({ length: MOST_MEANT }, (_, n) => choices.flatMap((c) => c[n] ?? c[0] ?? []).join(" "))
  return [...new Set(guesses)].filter((q) => { const { list, partly } = q && q !== wanted.join(" ") ? find(items, q, synonyms) : { list: [], partly: true }; return list.length > 0 && !partly })
}
