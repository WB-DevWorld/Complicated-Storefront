import { cache } from "react"
import { ownPrices } from "@/auth/trade"
import { type Brand, brandHandle, brands, categories, type Entry, type ListFacts, products, productsById } from "./catalogue"
import type { Storefront } from "./config"
import { type Category, isAvailable, type Product, type Region, type Variant } from "./medusa"
import { sellerFor } from "./seller"
import { sizesOf } from "./sizes"

/**
 * Price lists: a page such as /prices/paint or /prices/paint/20-l, with every price on it as of now.
 * They are worked out from the products, so nobody keeps them up to date. A list exists only when
 * enough products have a price, and when no other list has the same prices or the same name.
 */
export type PriceList = {
  /** Its address after /prices/, ready for a link. */
  path: string; name: string; count: number
  /** What it narrows, for its links. */
  category?: Pick<Category, "id" | "handle" | "name">; brand?: Brand; size?: string
  /** The products, cheapest first. */
  products: Entry[]
}
/** Fewer products with a price don't make a price list. */
export const PRICED = 8
/** So many products are read for one page, and so many prices stand on it. The rest are a link away. */
export const ON_LIST = 100, ROWS = 200

type Tree = Pick<Category, "id" | "handle" | "name" | "parent_category_id">[]
type Kind = NonNullable<Entry["kinds"]>[number]
/** Adds to a group of a map, and makes the group when it is new. */
const into = <K, V>(m: Map<K, V[]>, key: K, value: V) => { const had = m.get(key); if (had) had.push(value); else m.set(key, [value]) }

const cheapest = (e: Entry, size?: string) => Math.min(...e.kinds!.filter((k) => !size || k.sizes.includes(size)).map((k) => k.price))

export function priceListsIn(list: Entry[], all: Tree, made: Brand[]): Map<string, PriceList> {
  const found = new Map<string, PriceList>(), names = new Set<string>(), seen = new Set<string>()
  const add = (o: Omit<PriceList, "products" | "count">, some: Entry[]) => {
    if (some.length < PRICED || !o.path) return false
    const name = o.name.toLowerCase(), same = some.flatMap((e) => e.kinds!.filter((k) => !o.size || k.sizes.includes(o.size)).map((k) => k.id)).sort().join()
    if (found.has(o.path) || names.has(name) || seen.has(same)) return false
    names.add(name); seen.add(same)
    const price = new Map(some.map((e) => [e.id, cheapest(e, o.size)]))
    found.set(o.path, { ...o, count: some.length, products: [...some].sort((a, b) => price.get(a.id)! - price.get(b.id)! || a.title.localeCompare(b.title)) })
    return true
  }
  const priced = list.filter((e) => e.kinds?.length), byId = new Map(all.map((c) => [c.id, c]))
  const above = (id: string) => { const way = new Set<string>(); for (let c = byId.get(id); c && !way.has(c.id); c = byId.get(c.parent_category_id ?? "")) way.add(c.id); return way }
  const inKind = new Map<string, Entry[]>(), ofBrand = new Map<string, Entry[]>()
  for (const e of priced) {
    for (const id of new Set(e.categories.flatMap((c) => [...above(c)]))) into(inKind, id, e)
    if (e.brand) into(ofBrand, brandHandle(e.brand), e)
  }
  // From the bottom of the tree up: of two categories with the same products, the narrower one says more.
  const kinds = [...inKind].map(([id, some]) => ({ c: byId.get(id)!, some, depth: above(id).size })).sort((a, b) => b.depth - a.depth || a.c.name.localeCompare(b.c.name))
  const listed = kinds.filter(({ c, some }) => add({ path: at(c.handle), name: c.name, category: c }, some))
  for (const b of made) add({ path: `brands/${b.handle}`, name: b.name, brand: b }, ofBrand.get(b.handle) ?? [])
  // Only under a category that has a list, so each of these has a page that links to it.
  for (const { c, some } of listed) {
    const own = new Map<string, Entry[]>(), sizes = new Map<string, Entry[]>()
    for (const e of some) {
      if (e.brand) into(own, brandHandle(e.brand), e)
      for (const s of new Set(e.kinds!.flatMap((k) => k.sizes))) into(sizes, s, e)
    }
    for (const b of made) add({ path: `${at(c.handle)}/${b.handle}`, name: `${b.name} ${c.name}`, category: c, brand: b }, own.get(b.handle) ?? [])
    for (const [size, these] of [...sizes].sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))) add({ path: `${at(c.handle)}/${brandHandle(size)}`, name: `${c.name} ${size}`, category: c, size }, these)
  }
  return found
}
const at = encodeURIComponent

const worked = new WeakMap<Entry[], { from: Awaited<ReturnType<typeof brands>>; lists: Map<string, PriceList> }>()
/** The shop's price lists by address. Worked out once for each reading of the products. */
export async function priceLists(s: Storefront, region: Region) {
  const [list, all, made] = await Promise.all([products(s, region), categories(s), brands(s, region)])
  const had = worked.get(list)
  if (had?.from === made) return had.lists
  const lists = priceListsIn(list, all, made.brands)
  worked.set(list, { from: made, lists })
  return lists
}

/** The list at an address, whichever way the address was written. */
export const priceList = async (s: Storefront, region: Region, path: string[]) => (await priceLists(s, region)).get(path.map((x) => at(decodeURIComponent(x))).join("/"))

export type Row = { product: Product; variant: Variant; price: number; inStock: boolean }
/**
 * The rows of a list with the prices of this moment, read the way the product page reads them, and what
 * those rows say in short. `cut` says that the shop has more, so the highest price isn't known here.
 */
export const priceRows = cache(async (s: Storefront, region: Region, l: PriceList): Promise<{ rows: Row[]; cut: boolean; facts: ListFacts }> => {
  const some = l.products.slice(0, ON_LIST), next = l.products[ON_LIST]
  const now = await ownPrices(s, region, await productsById(s, region, some.map((e) => e.id)))
  const all = now.flatMap((product) => product.variants.flatMap((variant) => {
    const price = variant.calculated_price?.calculated_amount
    if (price === undefined || (l.size && !sizesOf(product, variant).includes(l.size))) return []
    return [{ product, variant, price, inStock: isAvailable(variant) && sellerFor(s, region.currency_code, product, variant).sold }]
  })).sort((a, b) => a.price - b.price)
  // Above the lowest price of the first product left out, this would no longer be all there is.
  const rows = (next ? all.filter((r) => r.price <= cheapest(next, l.size)) : all).slice(0, ROWS), cut = Boolean(next) || rows.length < all.length
  const shown = new Set(rows.map((r) => r.product.id)).size, has = new Set(rows.filter((r) => r.inStock).map((r) => r.product.id)).size
  const names = new Map(l.products.flatMap((e) => (e.brand ? [[brandHandle(e.brand) || e.brand, e.brand] as const] : [])))
  return { rows, cut, facts: { count: cut ? l.count : shown, inStock: cut ? 0 : has, price: rows.length ? { min: rows[0]!.price, max: cut ? undefined : rows.at(-1)!.price } : null, brands: [...names.values()] } }
})
