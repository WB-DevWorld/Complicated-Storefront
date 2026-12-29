import { type Entry, numbersOf, products as entries, productsById } from "@/lib/catalogue"
import type { Storefront } from "@/lib/config"
import { code, find, split } from "@/lib/find"
import type { Product, Region, Variant } from "@/lib/medusa"
import { apart, type Said, say } from "./said"

export const MOST_LINES = 50, MOST_TYPED = 5000
const MOST_LENGTH = 100, PRODUCTS = 3, KINDS = 12
export type Line = { text: string; quantity: number | null }
/** What a line turned out to mean: one kind by its code, some to choose from by a name, or nothing. */
export type Meant = Line & { exact: boolean; kinds: { p: Product; v: Variant; /** How many of the words are in its own name. */ fits?: number }[]; /** It was found by its words, best first. `words` is what was searched for, and `close` that nothing has all of them. */ said?: { words: string; close: boolean } }

const whole = (s: string | undefined) => (s && /^\d{1,6}$/.test(s) && Number(s) > 0 ? Number(s) : null)
/**
 * One product on each line, as people write them or paste them from a spreadsheet: "ABC-12, 5", "ABC-12 x 5",
 * "white paint 20L 3". Without a comma, tab or x the last number may belong to the name, so `loose` marks it.
 */
export function readLines(typed: string): (Line & { loose?: Line })[] {
  return typed.split(/\r?\n/).map((l) => l.trim().slice(0, MOST_LENGTH)).filter(Boolean).slice(0, MOST_LINES).map((text) => {
    const clear = text.match(/^(.+?)\s*(?:[,;\t]\s*|\s+[x×*]\s*)(\d{1,6})$/i)
    if (clear && whole(clear[2])) return { text: clear[1]!.trim(), quantity: whole(clear[2]) }
    const last = text.match(/^(.+)\s+(\d{1,6})$/)
    return { text, quantity: null, ...(last && whole(last[2]) ? { loose: { text: last[1]!.trim(), quantity: whole(last[2]) } } : {}) }
  })
}

/** The lines of a list, and whether there was more of it than is read at once. A cut never leaves half a number behind. */
export function linesOf(typed: string): { lines: string[]; more: boolean } {
  const whole = typed.trim(), read = whole.length > MOST_TYPED ? whole.slice(0, MOST_TYPED).replace(/\S*$/, "") : whole
  const all = read.split(/\r?\n/).flatMap((l) => apart(l.trim())).filter(Boolean)
  return { lines: all.slice(0, MOST_LINES).map((l) => (l.length > MOST_LENGTH ? l.slice(0, MOST_LENGTH).replace(/\S*$/, "").trim() : l)).filter(Boolean), more: whole.length > MOST_TYPED || all.length > MOST_LINES }
}

const sameWord = (a: string, b: string) => a === b || (a.length > 2 && b.length > 2 && (a.startsWith(b) || b.startsWith(a)))
/** Whether two words stand side by side in a product's name. */
const beside = (e: Entry | undefined, a = "", b = "") => {
  const [x] = split(a).slice(-1), [y] = split(b), name = e?.words.name ?? []
  return Boolean(x && y) && name.some((w, i) => sameWord(w, x!) && i + 1 < name.length && sameWord(name[i + 1]!, y!))
}
/** What the words of a line lead to, with the shop's own search. The names of products settle what the line alone leaves open. */
export function search(all: Entry[], said: Said): { words: string; quantity: number | null; list: Entry[]; close: boolean } {
  const look = (words: string) => { const { list, partly } = find(all, words); return { words, list, close: partly } }
  const answer = (quantity: number | null, x: ReturnType<typeof look>) => ({ ...x, quantity })
  if (said.doubt) {
    const named = look(said.doubt.all)
    if (!named.close && beside(named.list[0], ...said.doubt.pair)) return answer(null, named)
  }
  if (said.boxed) {
    const boxed = look(said.boxed)
    if (!boxed.close && beside(boxed.list[0], ...(said.boxed.split(/\s+/, 2) as [string, string]))) return answer(said.quantity, boxed)
  }
  return answer(said.quantity, look(said.words))
}
/** The kinds of these products, the likeliest first: those whose own name has the words, and never all of one product before the next. */
function likeliest(products: Product[], words: string) {
  const wanted = split(words)
  const fits = (v: Variant) => { const own: string[] = split([v.title, ...(v.options ?? []).map((o) => o.value)].join(" ")); return wanted.filter((w) => own.includes(w)).length }
  return products.flatMap((p, i) => p.variants.filter((v) => v.calculated_price).map((v) => ({ p, v, fits: fits(v) })).sort((a, b) => b.fits - a.fits).map((x, n) => ({ ...x, at: i + n }))).sort((a, b) => a.at - b.at)
}

/** Finds what each line means. `own` lays a customer's own prices over the products. */
export async function understand(s: Storefront, region: Region, typed: string[], own: (list: Product[]) => Promise<Product[]>): Promise<Meant[]> {
  const all = await entries(s, region), byCode = new Map<string, Entry[]>()
  for (const e of all) for (const c of new Set(e.words.codes)) byCode.set(c, [...(byCode.get(c) ?? []), e])
  const guesses = readLines(typed.join("\n")).map(({ loose, ...line }, i) => {
    // The whole line may be a code that ends in a number. If it isn't, the number is how many.
    const said = loose && !byCode.has(code(line.text)) ? loose : line
    const exact = byCode.get(code(said.text))
    if (exact) return { ...said, found: exact, exact: true }
    // No code: words. The number may still stand before a code, as in "5 T12".
    const text = typed[i]!, meant = say(text), before = meant?.quantity && /\d/.test(meant.words) ? byCode.get(code(meant.words)) : undefined
    if (before) return { text: meant!.words, quantity: meant!.quantity, found: before, exact: true }
    const { list, words, quantity, close } = meant ? search(all, meant) : { list: [], words: "", quantity: null, close: false }
    return { text, quantity, found: list.slice(0, PRODUCTS), exact: false, said: { words, close } }
  })
  const products = new Map((await own(await productsById(s, region, [...new Set(guesses.flatMap((g) => g.found.map((e) => e.id)))]))).map((p) => [p.id, p]))
  return guesses.map(({ found, exact, ...line }) => {
    if (line.said) return { ...line, exact: false, kinds: likeliest(found.flatMap((e) => products.get(e.id) ?? []), line.said.words).slice(0, KINDS) }
    const kinds = found.flatMap((e) => { const p = products.get(e.id); return p ? p.variants.map((v) => ({ p, v })) : [] })
    const named = exact ? kinds.filter(({ v }) => numbersOf(v).some((n) => code(n) === code(line.text))) : []
    const list = (named.length ? named : kinds).filter(({ v }) => v.calculated_price)
    // A number that two have is a question, also when only one of them can be bought.
    return { ...line, exact: list.length === 1 && named.length < 2, kinds: list.slice(0, KINDS) }
  })
}
