import { ownPrices } from "@/auth/trade"
import { INNER } from "@/settings/support"
import type { Storefront } from "./config"
import { find, meant, type Words, wordsOf } from "./find"
import { GOODS, LISTS, PRICES, remember, rememberEach } from "./keep"
import { sellerFor, sellerKey } from "./seller"
import { sizesOf } from "./sizes"
import { call, type Category, type Collection, inOrder, isAvailable, ownWords, type Product, product, productFields, realPrice, type Region, sale, type Variant } from "./medusa"

/**
 * Lists with sorting and filters. Medusa's store address can't sort by price or filter by brand or
 * specification, so the server keeps a small index of the shop's products for a few minutes: enough to
 * choose and order them. The price and stock a customer sees are half a minute old at most, or a minute
 * when nobody looked for a while. The basket always asks Medusa.
 */
export type Sort = "relevance" | "newest" | "price-asc" | "price-desc" | "name"
export type Filters = { brands?: string[]; inStock?: boolean; /** Only what costs less than before. */ sale?: boolean; minPrice?: number; maxPrice?: number; specifications?: Record<string, string[]> }
export type Facets = { brands: Count[]; specifications: { /** What filters and addresses call it. */ key: string; name: string; values: Count[] }[]; price: { min: number; max: number } | null; inStock: number; sale: number }
export type Count = { value: string; count: number }
export type Specification = { code?: string; group?: string; group_code?: string; group_order?: number; name: string; value: string; unit?: string }
export type Entry = { id: string; title: string; created: string; categories: string[]; collection: string | null; brand: string | null; specifications: Specification[]; price: number | null; inStock: boolean; /** One of its kinds costs less than before. */ sale?: boolean; words: Words; pictured?: boolean; code?: string; /** Its place, or what ERPNext calls the company. Left out for the shop's own. */ seller?: string; /** What has a price, for the price lists. */ kinds?: { id: string; price: number; sizes: string[] }[]; /** What can be chosen, such as sizes and colours. Left out where nothing can. */ versions?: Version[]; /** The version that the filters mean, when they leave some of several. */ version?: string }
/** One version of a product that has a price, with what its choices say. */
export type Version = { id: string; facts: Specification[]; price: number; inStock: boolean; sale: boolean }

const words = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null)
const rows = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : [])
export const brandOf = (p: Pick<Product, "metadata">) => words(p.metadata?.cetech_brand)
/** A warranty counts only when the PIM also says who gives it (`warranty_by`), as all teams agreed: nobody can hold a shop to one without a giver. */
export function specificationsOf(p: Pick<Product, "metadata">): Specification[] {
  const list = p.metadata?.cetech_specifications
  const all = Array.isArray(list) ? list.filter((x): x is Specification => Boolean(x && words(x.name) && (words(x.value) || typeof x.value === "number" || typeof x.value === "boolean"))).map((x) => ({ ...x, value: String(x.value) })) : []
  return all.some((x) => x.code === "warranty_by") ? all : all.filter((x) => x.code !== "warranty")
}
/** Who wrote a book, or made music or a film: the specification with the code `author`. `field` is what filters call it, for a list of everything by the same hand. */
export function authorsOf(p: Pick<Product, "metadata">): { field: string; names: string[] } | undefined {
  const said = specificationsOf(p).filter((s) => s.code === "author")
  return said.length ? { field: specificationKey(said[0]!), names: [...new Set(said.map((s) => s.value.trim()))] } : undefined
}
/** The PIM's code, so that a fact with a new name keeps its filter and every shared address. Its name where there is no code. */
export const specificationKey = (s: Pick<Specification, "code" | "name">) => words(s.code) ?? s.name
export const specificationValue = (s: Specification) => (s.unit ? `${s.value} ${s.unit}` : s.value)
/** The Bridge sends yes or no as true or false. Filters and addresses keep that, and a page says it in its own language. */
export const inWords = (value: string, t: { yes: string; no: string }) => (value === "true" ? t.yes : value === "false" ? t.no : value)
/** Specifications as a page prints them. One with several values comes from the Bridge as several, and is one line here. */
export function specificationLines(p: Pick<Product, "metadata">, t: { yes: string; no: string }) {
  const lines = new Map<string, { group: string; name: string; values: string[] }>()
  for (const s of specificationsOf(p)) {
    const group = s.group ?? "", key = JSON.stringify([group, s.name]), value = inWords(specificationValue(s), t), line = lines.get(key)
    if (!line) lines.set(key, { group, name: s.name, values: [value] })
    else if (!line.values.includes(value)) line.values.push(value)
  }
  return [...lines.values()].map(({ group, name, values }) => ({ group, name, value: values.join(", ") }))
}

const PAGE = 200, AT_ONCE = 4

/**
 * What a customer may call a kind of a product: Medusa's code, the shop's own number that ERPNext gave it, and the number under the bars on its box.
 * Where another product had that number first, ERPNext's ends in -WEB. The number without it then means both.
 */
export function numbersOf(v: Pick<Variant, "sku" | "metadata"> & Partial<Pick<Variant, "barcode" | "ean" | "upc">>): string[] {
  // American boxes show 12 digits. Written with 13 or 14, the same number begins with noughts.
  const bars = [v.barcode, v.ean, v.upc].flatMap((n) => { const own = words(n), short = own?.replace(/^0+(?=\d{12}$)/, ""); return own ? [own, short!, ...(/^\d{12}$/.test(short!) ? [`0${short}`] : [])] : [] })
  return [...new Set([v.sku, words(v.metadata?.erpnext_item), ownNumber(v), ...bars].flatMap((x) => x || []))]
}
/** The number the PIM gives by itself to each thing it knows. Like our own id of what an outside business sells (INNER), it stands on no box and in no list a customer has. */
const COUNTED = /^PIM-\d+/i
/**
 * The number people read on a page and say on the phone: the shop's or the seller's own, or Medusa's code where there is none.
 * None at all where both are only the PIM's count. Links and search engines keep Medusa's, and typing any of them still finds it.
 */
export const shownCode = (v: Pick<Variant, "sku" | "metadata">): string | undefined => [ownNumber(v), v.sku].find((x) => x && !COUNTED.test(x) && !INNER.test(x)) ?? undefined
/** What search engines read: Medusa's code, but never our id of an outside business's goods. */
export const skuOf = (v: Pick<Variant, "sku" | "metadata">): string | undefined => (v.sku && INNER.test(v.sku) ? shownCode(v) : v.sku ?? undefined)
const ownNumber = (v: Pick<Variant, "sku" | "metadata">): string | undefined => words(v.metadata?.erpnext_item)?.replace(/-WEB$/i, "") || words((v.metadata?.core as Record<string, unknown> | null | undefined)?.code) || v.sku || undefined

/** Choices that say nothing about the goods: the Bridge's name for a product without choices, and its choice between one piece and a pack. */
const NO_FACT = new Set(["Default option", "Pack size"])
function versionsOf(p: Product): Version[] | undefined {
  const options = (p.options ?? []).filter((o) => !NO_FACT.has(o.title))
  const all = options.length ? p.variants.flatMap((v) => {
    const price = realPrice(v.calculated_price)?.calculated_amount
    const facts = options.flatMap((o) => { const value = words(v.options?.find((x) => x.option_id === o.id)?.value); return value ? [{ name: o.title.trim(), value }] : [] })
    return price === undefined || !facts.length ? [] : [{ id: v.id, facts, price, inStock: isAvailable(v), sale: isAvailable(v) && Boolean(sale(v)) }]
  }) : []
  return all.length ? all : undefined
}
const plain = (name: string) => name.trim().toLowerCase()
/**
 * A colour is a choice of one product and a detail of another, and shoppers want one filter for both.
 * Choices come without a code, so they take the code that details of the same name have, when there is only one. Changes the list it is given.
 */
export function withCodes(list: Entry[]): Entry[] {
  const said = new Map<string, Set<string>>(), codes = new Map<string, Set<string>>()
  for (const e of list) for (const s of e.specifications) if (s.code) { const had = said.get(s.name); if (had) had.add(s.code); else said.set(s.name, new Set([s.code])) }
  for (const [name, own] of said) for (const code of own) { const one = words(code); if (one) codes.set(plain(name), (codes.get(plain(name)) ?? new Set()).add(one)) }
  // Without a code anywhere, "Colour" and "colour" still are one filter: the first way it is written. Every "Size: M" of a
  // shop is one object, and nothing is copied: with 50,000 products, copies kept everybody else waiting for a quarter of a second.
  const written = new Map<string, string>(), known = new Map<string, Map<string, Specification>>()
  const shared = (f: Specification) => {
    let values = known.get(f.name)
    if (!values) known.set(f.name, values = new Map())
    const had = values.get(f.value)
    if (had) return had
    const key = plain(f.name), name = written.get(key) ?? f.name, own = codes.get(key), made = own?.size === 1 ? { name, value: f.value, code: [...own][0]! } : { name, value: f.value }
    written.set(key, name); values.set(f.value, made)
    return made
  }
  for (const e of list) for (const v of e.versions ?? []) v.facts.forEach((x, i) => { v.facts[i] = shared(x) })
  return list
}

function entryOf(s: Storefront, currency: string, p: Product): Entry {
  const prices = p.variants.flatMap((v) => realPrice(v.calculated_price)?.calculated_amount ?? [])
  const said = [...rows(p.metadata?.cetech_local_texts).map((r) => r.text), ...Object.values((p.metadata?.cetech_search ?? {}) as object)].map((x) => words((x as { title?: unknown } | null)?.title))
  const facts = specificationsOf(p)
  return { id: p.id, title: p.title, created: p.created_at ?? "", categories: (p.categories ?? []).map((c) => c.id), collection: p.collection_id ?? null, brand: brandOf(p), specifications: facts,
    words: wordsOf({ name: [p.title, ...said], brand: brandOf(p), codes: [p.external_id, ...p.variants.flatMap(numbersOf)], more: [...p.variants.map((v) => v.title), ...facts.flatMap((f) => (f.value === "true" ? f.name : f.value === "false" ? [] : f.value)), ...(p.categories ?? []).map((c) => c.name)] }),
    price: prices.length ? Math.min(...prices) : null, inStock: p.variants.some((v) => realPrice(v.calculated_price) && isAvailable(v)), pictured: Boolean(p.thumbnail), sale: p.variants.some((v) => isAvailable(v) && sale(v)), code: p.external_id ?? undefined,
    seller: sellerKey(s, currency, p, p.variants.find((v) => sellerFor(s, currency, p, v).sold))?.is,
    kinds: p.variants.flatMap((v) => { const price = realPrice(v.calculated_price)?.calculated_amount; return price === undefined ? [] : [{ id: v.id, price, sizes: sizesOf(p, v) }] }), versions: versionsOf(p) }
}
async function readIndex(s: Storefront, region: Region): Promise<Entry[]> {
  const fields = "id,title,thumbnail,external_id,created_at,collection_id,+metadata,*options,*categories,*variants,*variants.options,*variants.calculated_price,+variants.inventory_quantity"
  const page = (offset: number) => call<{ products: Product[]; count: number }>(s, `/store/products?${new URLSearchParams({ region_id: region.id, limit: String(PAGE), offset: String(offset), order: "id", fields })}`)
  const start = await page(0)
  const offsets = Array.from({ length: Math.max(0, Math.ceil(start.count / PAGE) - 1) }, (_, i) => (i + 1) * PAGE)
  // Each page is read as it arrives: all of them at once would keep everybody else waiting, with many products.
  const own = ownWords(s), entry = (p: Product) => entryOf(s, region.currency_code, own(p)), found = start.products.map(entry)
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let o = offsets.shift(); o !== undefined; o = offsets.shift()) found.push(...(await page(o)).products.map(entry)) }))
  return withCodes([...new Map(found.map((e) => [e.id, e])).values()])
}

/** Shop and region are both in the key: one shop's products or prices never reach another. */
const index = (s: Storefront, region: Region) => remember(`products|${s.id}|${region.id}`, GOODS, () => readIndex(s, region))
/** The whole index, to look several things up at once. */
export const products = index

/** Whether choosing among these values narrows a list. An ISBN or a serial number has nearly one value for each product, so it finds one thing, as the search does. */
export function narrows(values: { count: number }[]) {
  const carried = values.reduce((n, v) => n + v.count, 0)
  return values.length > 1 && !(values.length > 5 && values.length > carried * 0.8)
}

const says = (facts: Specification[], key: string, values: string[]) => facts.some((s) => specificationKey(s) === key && values.includes(specificationValue(s)))
const has = (x: { price: number | null; inStock: boolean; sale?: boolean }, f: Filters) => !(f.inStock && !x.inStock) && !(f.sale && !x.sale)
  && (f.minPrice === undefined || (x.price !== null && x.price >= f.minPrice)) && (f.maxPrice === undefined || (x.price !== null && x.price <= f.maxPrice))
/**
 * The product as these filters leave it, or null when they leave nothing. When a size or a colour is asked for, one version must
 * have everything: a shirt that is sold out in M isn't found under "M, in stock", and price, stock and offer are those of the
 * versions that fit. `except` leaves one filter out.
 */
export function narrowed(e: Entry, f: Filters, except?: string): Entry | null {
  if (except !== "brand" && f.brands?.length && !(e.brand && f.brands.includes(e.brand))) return null
  const fits = (x: Parameters<typeof has>[0]) => has(x, except === "price" ? { ...f, minPrice: undefined, maxPrice: undefined } : f)
  // What the whole product says holds for each of its versions.
  const open = Object.entries(f.specifications ?? {}).filter(([key, values]) => except !== `s:${key}` && values.length && !says(e.specifications, key, values))
  if (!open.length) return fits(e) ? e : null
  const versions = e.versions?.filter((v) => fits(v) && open.every(([key, values]) => says(v.facts, key, values))) ?? []
  if (!versions.length) return null
  return { ...e, versions, price: Math.min(...versions.map((v) => v.price)), inStock: versions.some((v) => v.inStock), sale: versions.some((v) => v.sale),
    ...(versions.length < e.versions!.length ? { version: (versions.find((v) => v.inStock) ?? versions[0]!).id } : {}) }
}
export const matches = (e: Entry, f: Filters, except?: string) => narrowed(e, f, except) !== null
const LETTERS = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "XXXL", "3XL", "4XL", "5XL"]
/** Sizes and other numbers from small to large, when all of a group can be compared. Anything else keeps its order, the most used first. */
export function bySize<T extends { value: string }>(values: T[]): T[] {
  const read = values.map((v) => ({ v, letter: LETTERS.indexOf(v.value.toUpperCase()), number: /^(\d+(?:\.\d+)?)\s*(\D*)$/.exec(v.value) }))
  if (read.every((x) => x.letter >= 0)) return read.sort((a, b) => a.letter - b.letter).map((x) => x.v)
  if (read.every((x) => x.number && x.number[2] === read[0]!.number?.[2])) return read.sort((a, b) => Number(a.number![1]) - Number(b.number![1])).map((x) => x.v)
  return values
}
const ordered = (n: Map<string, number>): Count[] => [...n].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
/**
 * Each group counts what the other filters leave, so choosing one brand still shows the others. One
 * walk through the list: a product that fails no filter counts everywhere, one that fails a single
 * filter counts in that filter's own group only.
 */
export function facetsOf(list: Entry[], f: Filters): Facets {
  const brands = new Map<string, number>()
  // `last` is the product that said a value last, so that one product saying it twice counts once.
  const specs = new Map<string, { key: string; group: string; name: string; values: Map<string, { count: number; last: Entry }> }>()
  const add = (m: Map<string, number>, value: string) => m.set(value, (m.get(value) ?? 0) + 1)
  let min = Infinity, max = -Infinity, inStock = 0, onSale = 0
  const chosen = ["brand", "price", ...Object.keys(f.specifications ?? {}).map((name) => `s:${name}`)]
  const groupOf = (x: Specification) => { const key = specificationKey(x); let spec = specs.get(key); if (!spec) specs.set(key, spec = { key, group: `s:${key}`, name: x.name, values: new Map() }); return spec }
  for (const whole of list) {
    const left = narrowed(whole, f), fits = left !== null, only = fits ? null : chosen.find((group) => matches(whole, f, group))
    const e = left ?? (only ? narrowed(whole, f, only) : null) ?? whole
    const count = (spec: ReturnType<typeof groupOf>, x: Specification) => {
      const value = specificationValue(x), had = spec.values.get(value)
      if (!had) spec.values.set(value, { count: 1, last: whole })
      else if (had.last !== whole) { had.count++; had.last = whole }
    }
    for (const x of whole.specifications) { const spec = groupOf(x); if (fits || only === spec.group) count(spec, x) }
    // A choice counts where a version has it together with every other filter.
    const others = new Map<string, Entry | null>()
    for (const v of whole.versions ?? []) for (const x of v.facts) {
      const spec = groupOf(x)
      if (!fits && only !== spec.group) continue
      if (!others.has(spec.key)) others.set(spec.key, f.specifications?.[spec.key]?.length ? narrowed(whole, f, spec.group) : left)
      // With the other filters open to all versions, those that are sold out, too dear or not on offer still don't count.
      if (others.get(spec.key)?.versions?.includes(v) && has(v, f)) count(spec, x)
    }
    if (e.brand && (fits || only === "brand")) add(brands, e.brand)
    if (e.price !== null && (fits || only === "price")) { min = Math.min(min, e.price); max = Math.max(max, e.price) }
    if (fits && e.inStock) inStock++
    if (fits && e.sale) onSale++
  }
  return { brands: ordered(brands), specifications: [...specs.values()].map(({ key, name, values }) => ({ key, name, values: bySize(ordered(new Map([...values].map(([value, { count }]) => [value, count])))) })), price: min <= max ? { min, max } : null, inStock, sale: onSale }
}
/** Which of two comes first. What can't be bought now comes last, whatever the order. */
function before(sort: Sort) {
  const price = (e: Entry, last: number) => e.price ?? last
  const by: Record<Sort, ((a: Entry, b: Entry) => number) | null> = {
    relevance: null, newest: (a, b) => b.created.localeCompare(a.created), name: (a, b) => a.title.localeCompare(b.title),
    "price-asc": (a, b) => price(a, Infinity) - price(b, Infinity) || 0, "price-desc": (a, b) => price(b, -Infinity) - price(a, -Infinity) || 0,
  }
  const how = by[sort]
  return (a: Entry, b: Entry) => Number(b.inStock) - Number(a.inStock) || (how ? how(a, b) || a.id.localeCompare(b.id) : 0)
}
export const sorted = (list: Entry[], sort: Sort): Entry[] => [...list].sort(before(sort))

/**
 * What was worked out of a reading of the products, kept as long as the reading itself: every order of the whole list,
 * where the products of each category stand, and the lists asked for last. Without it each page view would sort and count
 * all products of the shop, while everybody else waits.
 */
type Work = { orders: Map<Sort, Entry[]>; categories?: Map<string, number[]>; lists: Map<string, { value: unknown; size: number }>; size: number }
const works = new WeakMap<Entry[], Work>()
function workOf(all: Entry[]) {
  const had: Work = works.get(all) ?? { orders: new Map(), lists: new Map(), size: 0 }
  works.set(all, had)
  return had
}
/** Together they never hold more than two things for each product, so a small shop keeps little, and what was asked for longest ago goes first. */
function once<T>(all: Entry[], key: string, make: () => T, sizeOf: (x: T) => number): T {
  const w = workOf(all), had = w.lists.get(key)
  if (had) { w.lists.delete(key); w.lists.set(key, had); return had.value as T }
  const value = make(), size = sizeOf(value) + 10, room = all.length * 2
  if (size > room) return value
  w.lists.set(key, { value, size }); w.size += size
  for (const [old, { size }] of w.lists) { if (w.size <= room) break; w.lists.delete(old); w.size -= size }
  return value
}
function inOrderOf(all: Entry[], sort: Sort) {
  const { orders } = workOf(all), had = orders.get(sort) ?? sorted(all, sort)
  orders.set(sort, had)
  return had
}
function byCategory(all: Entry[]) {
  const w = workOf(all)
  if (w.categories) return w.categories
  const found = w.categories = new Map<string, number[]>()
  all.forEach((e, i) => { for (const c of new Set(e.categories)) { const at = found.get(c); if (at) at.push(i); else found.set(c, [i]) } })
  return found
}
/** Where the products of any of these categories stand in the list, each once. */
function placesOf(all: Entry[], categoryIds: string[]): number[] {
  const some = [...new Set(categoryIds)].flatMap((c) => byCategory(all).get(c) ?? [])
  return categoryIds.length > 1 ? [...new Set(some)].sort((a, b) => a - b) : some
}

/** What a list is about, before any filter. `brands` holds every spelling of one brand. `seller`: what its goods name, and whether it is the shop's own company, whose goods may name nobody. */
export type Scope = { categoryIds?: string[]; collectionId?: string; brands?: string[]; seller?: { keys: string[]; own: boolean } }
function within(list: Entry[], o: Scope): Entry[] {
  if (!o.categoryIds && !o.collectionId && !o.brands && !o.seller) return list
  const kinds = o.categoryIds && new Set(o.categoryIds)
  return list.filter((e) => (!kinds || e.categories.some((c) => kinds.has(c))) && (!o.collectionId || e.collection === o.collectionId) && (!o.brands || (e.brand !== null && o.brands.includes(e.brand)))
    && (!o.seller || (e.seller === undefined ? o.seller.own : o.seller.keys.includes(e.seller))))
}

const keyOf = ({ categoryIds, collectionId, brands, seller }: Scope) => [categoryIds, collectionId, brands, seller]
/** What `within` finds in the whole list: in this order, or as Medusa gave it. */
function scoped(all: Entry[], o: Scope, sort?: Sort): Entry[] {
  if (!o.categoryIds) return within(sort ? inOrderOf(all, sort) : all, o)
  const at = placesOf(all, o.categoryIds)
  // Sorting a few is quicker than going through all of them.
  if (sort && at.length * 8 >= all.length) return within(inOrderOf(all, sort), o)
  const some = within(at.map((i) => all[i]!), { ...o, categoryIds: undefined })
  return sort ? sorted(some, sort) : some
}
const facetsIn = (all: Entry[], o: Scope, f: Filters) => once(all, JSON.stringify(["facets", keyOf(o), f]), () => facetsOf(scoped(all, o), f), (x) => x.brands.length + x.specifications.reduce((n, g) => n + g.values.length + 1, 0))

/** A brand's name in an address. Two spellings of one brand meet here. Empty when nothing of the name can stand in one. */
export const brandHandle = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
export type Brand = { handle: string; name: string; names: string[]; count: number }
/** Fewer products than this don't make a list worth a page of its own in search. */
export const ENOUGH = 3

/**
 * Every brand, and for each category the brands worth a page there. A page for one brand in one
 * category is left out when it would show the same products as another page: the whole category, the
 * whole brand, or a category below it.
 */
export function brandsIn(list: Entry[], all: Pick<Category, "id" | "parent_category_id">[]): { brands: Brand[]; inCategory: Map<string, Brand[]> } {
  const spelled = new Map<string, Map<string, number>>(), pairs = new Map<string, Map<string, number>>(), sizes = new Map<string, number>()
  const above = new Map(all.map((c) => [c.id, c.parent_category_id ?? null]))
  const add = (m: Map<string, number>, key: string) => m.set(key, (m.get(key) ?? 0) + 1)
  const inner = (m: Map<string, Map<string, number>>, key: string) => { const found = m.get(key) ?? new Map<string, number>(); m.set(key, found); return found }
  for (const e of list) {
    const handle = e.brand ? brandHandle(e.brand) : ""
    if (handle) add(inner(spelled, handle), e.brand!)
    const kinds = new Set(e.categories)
    for (const id of kinds) { const parent = above.get(id); if (parent) kinds.add(parent) }
    for (const id of kinds) { add(sizes, id); if (handle) add(inner(pairs, id), handle) }
  }
  const brands = [...spelled].map(([handle, names]) => {
    const by = [...names].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    return { handle, name: by[0]![0], names: by.map(([n]) => n), count: by.reduce((n, [, c]) => n + c, 0) }
  }).sort((a, b) => a.name.localeCompare(b.name))
  const known = new Map(brands.map((b) => [b.handle, b])), inCategory = new Map<string, Brand[]>()
  for (const [id, counts] of pairs) {
    const below = all.filter((c) => c.parent_category_id === id)
    const own = [...counts].filter(([handle, n]) => n >= ENOUGH && n < sizes.get(id)! && n < known.get(handle)!.count && !below.some((c) => pairs.get(c.id)?.get(handle) === n))
    if (own.length) inCategory.set(id, own.map(([handle, count]) => ({ ...known.get(handle)!, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)))
  }
  return { brands, inCategory }
}
const worked = new WeakMap<Entry[], ReturnType<typeof brandsIn>>()
/** The brands in the shop. Worked out once for each reading of the products. */
export async function brands(s: Storefront, region: Region) {
  const [list, all] = await Promise.all([index(s, region), categories(s)])
  const found = worked.get(list) ?? brandsIn(list, all)
  worked.set(list, found)
  return found
}

export type ListFacts = { count: number; inStock: number; price: { min: number; /** Left out where only the cheapest are known. */ max?: number } | null; brands: string[] }
/** What can truly be said about a list today: how many products, their prices, and the brands most of them carry. */
export const factsIn = (list: Entry[]): ListFacts => factsOf(list.length, facetsOf(list, {}))
const factsOf = (count: number, { price, inStock, brands }: Facets): ListFacts =>
  ({ count, inStock, price, brands: [...new Map([...brands].reverse().map((b) => [brandHandle(b.value) || b.value, b.value])).values()].reverse() })
export async function listFacts(s: Storefront, region: Region, scope: Scope) {
  const all = await index(s, region)
  return factsOf(chosenIn(all, scope, {}, "name").length, facetsIn(all, scope, {}))
}
const chosenIn = (all: Entry[], o: Scope, f: Filters, sort: Sort) => once(all, JSON.stringify(["list", sort, keyOf(o), f]), () => (Object.values(f.specifications ?? {}).some((v) => v.length)
  // A chosen size has a price and stock of its own, so the order that is ready doesn't hold.
  ? sorted(scoped(all, o).flatMap((e) => narrowed(e, f) ?? []), sort) : scoped(all, o, sort).filter((e) => matches(e, f))), (x) => x.length)

const MOST_FOUND = 500
export async function listing(s: Storefront, region: Region, o: Scope & { q?: string; /** Whether to guess what was meant when nothing is found. */ guess?: boolean; sort?: Sort; filters?: Filters; limit: number; offset: number }): Promise<{ products: Product[]; /** The version that the filters mean, by the product's id. */ versions: Map<string, string>; count: number; facets: Facets; partly: boolean; /** When a search found nothing: what may have been meant. */ meant: string[] }> {
  const [all, found] = await Promise.all([
    index(s, region),
    // Medusa also reads the descriptions, which the index leaves out.
    o.q ? call<{ products: { id: string }[] }>(s, `/store/products?${new URLSearchParams({ q: o.q, limit: String(MOST_FOUND), fields: "id" })}`) : null,
  ])
  const filters = o.filters ?? {}
  let chosen: Entry[], facets: Facets, partly = false, guesses: string[] = []
  if (o.q) {
    const named = new Set(found!.products.map((p) => p.id)), known = new Map(all.flatMap((e) => (named.has(e.id) ? [[e.id, e] as const] : [])))
    const ours = find(all, o.q, s.search.synonyms), theirs = found!.products.flatMap((p) => known.get(p.id) ?? [])
    // Something Medusa found has every word, so it comes before a product that only has some.
    partly = ours.partly && !theirs.length
    const every = [...new Set(ours.partly && theirs.length ? theirs : [...ours.list, ...theirs])]
    if (o.guess && !every.length) guesses = meant(all, o.q, s.search.synonyms)
    const list = within(every, o)
    chosen = sorted(list.flatMap((e) => narrowed(e, filters) ?? []), o.sort ?? "relevance"); facets = facetsOf(list, filters)
  } else { chosen = chosenIn(all, o, filters, o.sort ?? "name"); facets = facetsIn(all, o, filters) }
  const here = chosen.slice(o.offset, o.offset + o.limit), ids = here.map((e) => e.id), versions = new Map(here.flatMap((e) => (e.version ? [[e.id, e.version] as const] : [])))
  return { products: await ownPrices(s, region, await productsById(s, region, ids)), versions, count: chosen.length, facets, partly, meant: guesses }
}

/** Of these products, in this order, the ones people can buy now, at the shopper's own prices. */
export async function forSale(s: Storefront, region: Region, ids: string[], most: number): Promise<Product[]> {
  const all = ids.length ? await ownPrices(s, region, await productsById(s, region, ids)) : []
  return all.filter((p) => p.variants.some((v) => realPrice(v.calculated_price) && isAvailable(v))).slice(0, most)
}

/** These products, in this order, with price and stock. */
export async function productsById(s: Storefront, region: Region, ids: string[]): Promise<Product[]> {
  return rememberEach(`product|${s.id}|${region.id}|`, PRICES, ids, (some) => readProducts(s, region, some))
}
async function readProducts(s: Storefront, region: Region, ids: string[]) {
  const query = new URLSearchParams({ region_id: region.id, limit: String(ids.length), fields: productFields })
  ids.forEach((id) => query.append("id[]", id))
  const { products } = await call<{ products: Product[] }>(s, `/store/products?${query}`)
  return products.map(inOrder).map(ownWords(s))
}

/** The products at these addresses that are sold here, in this order. For a row inside a text, so never a reason to lose a page. */
export async function byHandle(s: Storefront, region: Region, wanted: string[]): Promise<Product[]> {
  try {
    const all = await Promise.all([...new Set(wanted)].map((h) => product(s, region.id, h)))
    return await ownPrices(s, region, all.filter((p): p is Product => Boolean(p?.variants.some((v) => realPrice(v.calculated_price)))))
  } catch { return [] }
}

/** The products with these codes of the PIM that can be bought here, in the order of the codes. Never a reason to lose a page. */
export async function byCode(s: Storefront, region: Region, codes: string[], most: number): Promise<Product[]> {
  try {
    const wanted = new Set(codes), known = new Map((await index(s, region)).flatMap((e) => (e.code && e.inStock && wanted.has(e.code) ? [[e.code, e.id] as const] : [])))
    const ids = [...new Set(codes)].flatMap((c) => known.get(c) ?? []).slice(0, most)
    return ids.length ? await ownPrices(s, region, await productsById(s, region, ids)) : []
  } catch { return [] }
}

/**
 * The newest product of each group that can be bought now, no product twice, with one question to Medusa. For their pictures, so never a reason to lose a page.
 * With `again`, only products with a picture, and one may come back where a group has no other.
 */
export async function firstOfEach(s: Storefront, region: Region, groups: { id: string; categoryIds: string[] }[], again = false): Promise<Map<string, Product>> {
  try {
    const all = await index(s, region), newer = before("newest"), taken = new Map<string, string>(), used = new Set<string>()
    for (const g of groups) {
      let first: Entry | undefined, other: Entry | undefined
      for (const i of placesOf(all, g.categoryIds)) {
        const e = all[i]!
        if (!e.inStock || (again && !e.pictured)) continue
        if (!used.has(e.id) && (!first || newer(e, first) < 0)) first = e
        if (again && (!other || newer(e, other) < 0)) other = e
      }
      const e = first ?? other
      if (e) { used.add(e.id); taken.set(g.id, e.id) }
    }
    const found = new Map((await productsById(s, region, [...used])).map((p) => [p.id, p]))
    return new Map([...taken].flatMap(([group, id]) => { const p = found.get(id); return p ? [[group, p] as const] : [] }))
  } catch { return new Map() }
}

/** How many products each group has here. For a word under its name, so never a reason to lose a page. */
export async function countOfEach(s: Storefront, region: Region, groups: { id: string; categoryIds: string[] }[]): Promise<Map<string, number>> {
  try {
    const list = await index(s, region)
    return new Map(groups.map((g) => [g.id, placesOf(list, g.categoryIds).length]))
  } catch { return new Map() }
}

/** The categories, with everything above them, and the collections that have a product now. */
export async function inUse(s: Storefront, region: Region) {
  const [list, all] = await Promise.all([index(s, region), categories(s)])
  const used = new Set(byCategory(list).keys()), above = new Map(all.map((c) => [c.id, c.parent_category_id]))
  for (const id of used) { const parent = above.get(id); if (parent) used.add(parent) }
  return { categories: used, collections: new Set(list.flatMap((e) => e.collection ?? [])) }
}

/** The whole category tree, flat. `parent_category_id` joins it. */
export const categories = (s: Storefront) => remember(`categories|${s.id}`, LISTS, async () => {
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
export const collections = (s: Storefront) => remember(`collections|${s.id}`, LISTS, async () =>
  (await call<{ collections: Collection[] }>(s, "/store/collections?limit=200&fields=id,title,handle")).collections)
