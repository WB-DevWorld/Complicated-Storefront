import { type Entry, numbersOf, products as entries, productsById } from "@/lib/catalogue"
import type { Storefront } from "@/lib/config"
import { code, find } from "@/lib/find"
import type { Product, Region, Variant } from "@/lib/medusa"

export const MOST_LINES = 50
const MOST_LENGTH = 100, PRODUCTS = 3, KINDS = 12
export type Line = { text: string; quantity: number | null }
/** What a line turned out to mean: one kind by its code, some to choose from by a name, or nothing. */
export type Meant = Line & { exact: boolean; kinds: { p: Product; v: Variant }[] }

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

/** Finds what each line means. `own` lays a customer's own prices over the products. */
export async function understand(s: Storefront, region: Region, typed: string, own: (list: Product[]) => Promise<Product[]>): Promise<Meant[]> {
  const all = await entries(s, region), byCode = new Map<string, Entry[]>()
  for (const e of all) for (const c of new Set(e.words.codes)) byCode.set(c, [...(byCode.get(c) ?? []), e])
  const guesses = readLines(typed).map(({ loose, ...line }) => {
    // The whole line may be a code that ends in a number. If it isn't, the number is how many.
    const said = loose && !byCode.has(code(line.text)) ? loose : line
    const exact = byCode.get(code(said.text))
    return { ...said, found: exact ?? find(all, said.text).list.slice(0, PRODUCTS), exact: Boolean(exact) }
  })
  const products = new Map((await own(await productsById(s, region, [...new Set(guesses.flatMap((g) => g.found.map((e) => e.id)))]))).map((p) => [p.id, p]))
  return guesses.map(({ found, exact, ...line }) => {
    const kinds = found.flatMap((e) => { const p = products.get(e.id); return p ? p.variants.map((v) => ({ p, v })) : [] })
    const named = exact ? kinds.filter(({ v }) => numbersOf(v).some((n) => code(n) === code(line.text))) : []
    const list = (named.length ? named : kinds).filter(({ v }) => v.calculated_price)
    // A number that two have is a question, also when only one of them can be bought.
    return { ...line, exact: list.length === 1 && named.length < 2, kinds: list.slice(0, KINDS) }
  })
}
