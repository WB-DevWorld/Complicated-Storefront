import { cache } from "react"
import type { Storefront } from "./config"
import { find, type Words, wordsOf } from "./find"
import { call, type Category, type Collection, inOrder, isAvailable, type Product, productFields, type Region } from "./medusa"

/**
 * Lists with sorting and filters. Medusa's store address can't sort by price or filter by brand or
 * specification, so the server keeps a small index of the shop's products for a few minutes: enough to
 * choose and order them. What the customer sees, price and stock included, is read fresh for the page.
 */
export type Sort = "relevance" | "newest" | "price-asc" | "price-desc" | "name"
export type Filters = { brands?: string[]; inStock?: boolean; minPrice?: number; maxPrice?: number; specifications?: Record<string, string[]> }
export type Facets = { brands: Count[]; specifications: { name: string; values: Count[] }[]; price: { min: number; max: number } | null; inStock: number }
export type Count = { value: string; count: number }
export type Specification = { group?: string; name: string; value: string; unit?: string }
export type Entry = { id: string; title: string; created: string; categories: string[]; collection: string | null; brand: string | null; specifications: Specification[]; price: number | null; inStock: boolean; words: Words; pictured?: boolean }

const words = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null)
const rows = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : [])
export const brandOf = (p: Pick<Product, "metadata">) => words(p.metadata?.cetech_brand)
export function specificationsOf(p: Pick<Product, "metadata">): Specification[] {
  const list = p.metadata?.cetech_specifications
  return Array.isArray(list) ? list.filter((x): x is Specification => Boolean(x && words(x.name) && (words(x.value) || typeof x.value === "number"))).map((x) => ({ ...x, value: String(x.value) })) : []
}
export const specificationValue = (s: Specification) => (s.unit ? `${s.value} ${s.unit}` : s.value)

const FRESH = 5 * 60_000, PAGE = 200, AT_ONCE = 4
const kept = new Map<string, { at: number; value: unknown; renewing: boolean }>()
const first = new Map<string, Promise<unknown>>()

/** Keeps an answer for a few minutes, and renews it while people still get the old one. The key must name the shop. */
async function remember<T>(key: string, read: () => Promise<T>): Promise<T> {
  const had = kept.get(key)
  if (had) {
    if (Date.now() - had.at > FRESH && !had.renewing) {
      had.renewing = true
      read().then((value) => kept.set(key, { at: Date.now(), value, renewing: false }), (error) => {
        had.renewing = false
        console.error(JSON.stringify({ event: "renew_failed", key, reason: String(error.message) }))
      })
    }
    return had.value as T
  }
  const reading = first.get(key) ?? read()
    .then((value) => { kept.set(key, { at: Date.now(), value, renewing: false }); return value })
    .finally(() => first.delete(key))
  first.set(key, reading)
  return reading as Promise<T>
}

async function readIndex(s: Storefront, region: Region): Promise<Entry[]> {
  const fields = "id,title,thumbnail,external_id,created_at,collection_id,+metadata,*categories,*variants,*variants.calculated_price,+variants.inventory_quantity"
  const page = (offset: number) => call<{ products: Product[]; count: number }>(s, `/store/products?${new URLSearchParams({ region_id: region.id, limit: String(PAGE), offset: String(offset), order: "id", fields })}`)
  const start = await page(0)
  const offsets = Array.from({ length: Math.max(0, Math.ceil(start.count / PAGE) - 1) }, (_, i) => (i + 1) * PAGE)
  const found = [...start.products]
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let o = offsets.shift(); o !== undefined; o = offsets.shift()) found.push(...(await page(o)).products) }))
  const list = [...new Map(found.map((p) => [p.id, p])).values()]
  return list.map((p) => {
    const prices = p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? [])
    const said = [...rows(p.metadata?.cetech_local_texts).map((r) => r.text), ...Object.values((p.metadata?.cetech_search ?? {}) as object)].map((x) => words((x as { title?: unknown } | null)?.title))
    const facts = specificationsOf(p)
    return { id: p.id, title: p.title, created: p.created_at ?? "", categories: (p.categories ?? []).map((c) => c.id), collection: p.collection_id ?? null, brand: brandOf(p), specifications: facts,
      words: wordsOf({ name: [p.title, ...said], brand: brandOf(p), codes: [p.external_id, ...p.variants.map((v) => v.sku)], more: [...p.variants.map((v) => v.title), ...facts.map((f) => f.value), ...(p.categories ?? []).map((c) => c.name)] }),
      price: prices.length ? Math.min(...prices) : null, inStock: p.variants.some((v) => v.calculated_price && isAvailable(v)), pictured: Boolean(p.thumbnail) }
  })
}

/** Shop and region are both in the key: one shop's products or prices never reach another. */
const index = (s: Storefront, region: Region) => remember(`products|${s.id}|${region.id}`, () => readIndex(s, region))

export function matches(e: Entry, f: Filters, except?: string) {
  if (except !== "brand" && f.brands?.length && !(e.brand && f.brands.includes(e.brand))) return false
  if (f.inStock && !e.inStock) return false
  if (except !== "price" && f.minPrice !== undefined && !(e.price !== null && e.price >= f.minPrice)) return false
  if (except !== "price" && f.maxPrice !== undefined && !(e.price !== null && e.price <= f.maxPrice)) return false
  return Object.entries(f.specifications ?? {}).every(([name, values]) => except === `s:${name}` || !values.length || e.specifications.some((s) => s.name === name && values.includes(specificationValue(s))))
}
function count(values: string[]): Count[] {
  const n = new Map<string, number>()
  for (const v of values) n.set(v, (n.get(v) ?? 0) + 1)
  return [...n].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
}
/** Each group counts what the other filters leave, so choosing one brand still shows the others. */
export function facetsOf(list: Entry[], f: Filters): Facets {
  const names = [...new Set(list.flatMap((e) => e.specifications.map((s) => s.name)))]
  const prices = list.filter((e) => matches(e, f, "price")).flatMap((e) => e.price ?? [])
  return {
    brands: count(list.filter((e) => matches(e, f, "brand")).flatMap((e) => e.brand ?? [])),
    specifications: names.map((name) => ({ name, values: count(list.filter((e) => matches(e, f, `s:${name}`)).flatMap((e) => [...new Set(e.specifications.filter((s) => s.name === name).map(specificationValue))])) })),
    price: prices.length ? { min: prices.reduce((a, b) => Math.min(a, b)), max: prices.reduce((a, b) => Math.max(a, b)) } : null,
    inStock: list.filter((e) => matches(e, { ...f, inStock: true })).length,
  }
}
export function sorted(list: Entry[], sort: Sort): Entry[] {
  const price = (e: Entry, last: number) => e.price ?? last
  const by: Record<Sort, ((a: Entry, b: Entry) => number) | null> = {
    relevance: null, newest: (a, b) => b.created.localeCompare(a.created), name: (a, b) => a.title.localeCompare(b.title),
    "price-asc": (a, b) => price(a, Infinity) - price(b, Infinity) || 0, "price-desc": (a, b) => price(b, -Infinity) - price(a, -Infinity) || 0,
  }
  const how = by[sort]
  // What can't be bought now comes last, whatever the order.
  return [...list].sort((a, b) => Number(b.inStock) - Number(a.inStock) || (how ? how(a, b) || a.id.localeCompare(b.id) : 0))
}

const MOST_FOUND = 500
export async function listing(s: Storefront, region: Region, o: { q?: string; categoryIds?: string[]; collectionId?: string; sort?: Sort; filters?: Filters; limit: number; offset: number }): Promise<{ products: Product[]; count: number; facets: Facets; partly: boolean }> {
  const [all, found] = await Promise.all([
    index(s, region),
    // Medusa also reads the descriptions, which the index leaves out.
    o.q ? call<{ products: { id: string }[] }>(s, `/store/products?${new URLSearchParams({ q: o.q, limit: String(MOST_FOUND), fields: "id" })}`) : null,
  ])
  const known = new Map(all.map((e) => [e.id, e]))
  const ours = o.q ? find(all, o.q) : null, theirs = found?.products.flatMap((p) => known.get(p.id) ?? []) ?? []
  // Something Medusa found has every word, so it comes before a product that only has some.
  const partly = Boolean(ours?.partly && !theirs.length)
  let list = ours ? [...new Set(ours.partly && theirs.length ? theirs : [...ours.list, ...theirs])] : all
  if (o.categoryIds) { const wanted = new Set(o.categoryIds); list = list.filter((e) => e.categories.some((c) => wanted.has(c))) }
  if (o.collectionId) list = list.filter((e) => e.collection === o.collectionId)
  const filters = o.filters ?? {}
  const chosen = sorted(list.filter((e) => matches(e, filters)), o.sort ?? (o.q ? "relevance" : "name"))
  const ids = chosen.slice(o.offset, o.offset + o.limit).map((e) => e.id)
  return { products: await productsById(s, region, ids), count: chosen.length, facets: facetsOf(list, filters), partly }
}

/** These products, in this order, with price and stock as Medusa has them now. */
export async function productsById(s: Storefront, region: Region, ids: string[]): Promise<Product[]> {
  if (!ids.length) return []
  const query = new URLSearchParams({ region_id: region.id, limit: String(ids.length), fields: productFields })
  ids.forEach((id) => query.append("id[]", id))
  const { products } = await call<{ products: Product[] }>(s, `/store/products?${query}`)
  return ids.flatMap((id) => products.find((p) => p.id === id) ?? []).map(inOrder)
}

/**
 * The newest product of each group that can be bought now, no product twice, with one question to Medusa. For their pictures, so never a reason to lose a page.
 * With `again`, only products with a picture, and one may come back where a group has no other.
 */
export async function firstOfEach(s: Storefront, region: Region, groups: { id: string; categoryIds: string[] }[], again = false): Promise<Map<string, Product>> {
  try {
    const list = sorted((await index(s, region)).filter((e) => e.inStock && (!again || e.pictured)), "newest"), taken = new Map<string, string>(), used = new Set<string>()
    for (const g of groups) {
      const fit = list.filter((x) => x.categories.some((c) => g.categoryIds.includes(c))), e = fit.find((x) => !used.has(x.id)) ?? (again ? fit[0] : undefined)
      if (e) { used.add(e.id); taken.set(g.id, e.id) }
    }
    const found = new Map((await productsById(s, region, [...used])).map((p) => [p.id, p]))
    return new Map([...taken].flatMap(([group, id]) => { const p = found.get(id); return p ? [[group, p] as const] : [] }))
  } catch { return new Map() }
}

/** The categories, with everything above them, and the collections that have a product now. */
export async function inUse(s: Storefront, region: Region) {
  const [list, all] = await Promise.all([index(s, region), categories(s)])
  const used = new Set(list.flatMap((e) => e.categories)), above = new Map(all.map((c) => [c.id, c.parent_category_id]))
  for (const id of used) { const parent = above.get(id); if (parent) used.add(parent) }
  return { categories: used, collections: new Set(list.flatMap((e) => e.collection ?? [])) }
}

/** The whole category tree, flat. `parent_category_id` joins it. */
export const categories = (s: Storefront) => remember(`categories|${s.id}`, async () => {
  const list: Category[] = []
  for (;;) {
    const got = await call<{ product_categories: Category[]; count: number }>(s, `/store/product-categories?limit=${PAGE}&offset=${list.length}&fields=id,name,handle,description,parent_category_id,rank,+metadata`)
    list.push(...got.product_categories)
    if (!got.product_categories.length || list.length >= got.count) return list
  }
})
/** A category's own id and those of everything under it. */
export function branch(all: Category[], id: string): string[] {
  const seen = new Set([id])
  for (const known of seen) for (const c of all) if (c.parent_category_id === known) seen.add(c.id)
  return [...seen]
}
export const collections = cache(async (s: Storefront) =>
  (await call<{ collections: Collection[] }>(s, "/store/collections?limit=200&fields=id,title,handle")).collections)
