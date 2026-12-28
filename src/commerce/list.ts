import { asFilters, cleared, inUse, isFiltered, isNarrowed, pageNumbers, PER_PAGE, type Query, SHOW, SORTS, specField, writeQuery } from "@/components/catalogue/query"
import { isColour } from "@/components/catalogue/swatch"
import { type Branch, trail, tree } from "@/components/catalogue/tree"
import { branch, brands, categories, countOfEach, type Facets, firstOfEach, inWords, listFacts as factsOf, listing, narrows, type Scope } from "@/lib/catalogue"
import { market, type Product, type Region } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { priceLists } from "@/lib/price-lists"
import { ratesFor } from "@/lib/rates"
import { factsText } from "@/seo/lists"
import { fill, seoText } from "@/text/seo"

type Where = ReturnType<typeof place>
/** So many specifications have a filter, those most products carry first. */
const SPECS = 6
/** Longer than this it is a text to read, such as ingredients or measures, and nothing to tick. */
const TEXT = 80

/** Where a link leads. `rel` is for search engines: a filtered list is not worth their time. */
export type To = { href: string; rel?: string }
export type Kind = { id: string; name: string; href: string; count: number; here?: boolean }
export type Below = { id: string; name: string; href: string }
/** A value to choose. `value` is what the form sends and `name` what people read. */
export type Value = { value: string; name: string; count: number; on: boolean }
/**
 * A group of filters. The kind says how a shopper answers it: by choosing values, by one yes or no
 * for each line, or with a lowest and a highest number. `on` is whether anything in it is in use.
 * `key` tells the groups apart: names don't, because a specification may be called "Brand" too.
 */
export type Group = { key: string; name: string; on: boolean } & (
  | { kind: "choices"; field: string; /** Its values are colours, so a dot can stand beside each. */ colours: boolean; values: Value[] }
  | { kind: "switches"; lines: { field: string; value: string; name: string; on: boolean; count?: number }[] }
  | { kind: "range"; /** What the numbers are. Only prices so far. */ of: "price" | "number"; unit?: string; fields: [least: string, most: string]; least: number; most: number; from?: number; to?: number; step: number | "any"; shown: [least: string, most: string] })
/** What a form doesn't ask about but must send along, as hidden fields. */
export type Kept = [name: string, value: string][]

/** A list's facts with their currency, for its title and description. */
export async function factsFor({ shop, country }: Where, scope: Scope) {
  const m = await market(shop, country)
  return m && { ...(await factsOf(shop, m.region, scope)), currency: m.region.currency_code }
}
/** The price list about the same products as a list, when there is one. */
export async function pricesFor({ shop, country }: Where, path: string) {
  const m = await market(shop, country)
  return m ? (await priceLists(shop, m.region)).get(path) : undefined
}
const hrefOf = (w: Where, c: { handle: string }) => `${w.path}/categories/${encodeURIComponent(c.handle)}`

/** The main categories, for somebody who has found nothing. */
export const mainKinds = async (w: Where): Promise<Below[]> => tree(await categories(w.shop)).map((c) => ({ id: c.id, name: c.name, href: hrefOf(w, c) }))

/** The categories below a category, or beside it when nothing is below, each with how many products it has. Those without any are left out. */
async function kindsNear(w: Where, handle?: string): Promise<Kind[]> {
  const [all, m] = await Promise.all([categories(w.shop), market(w.shop, w.country)])
  if (!m) return []
  const top = tree(all), way = handle ? trail(top, handle) : [], here = way.at(-1)
  const list = !here ? top : here.children.length ? here.children : way.at(-2)?.children ?? top
  const counts = await countOfEach(w.shop, m.region, list.map((c) => ({ id: c.id, categoryIds: branch(all, c.id) })))
  return list.flatMap((c) => { const count = counts.get(c.id) ?? 0; return count || c === here ? [{ id: c.id, name: c.name, href: hrefOf(w, c), count, here: c === here }] : [] })
}
/** Categories as links, and on asking also with one product of each and how many there are. */
export function kindsBelow(w: Where, below: Branch[]) {
  return {
    links: below.map((c): Below => ({ id: c.id, name: c.name, href: hrefOf(w, c) })),
    seen: async () => {
      const [all, m] = await Promise.all([categories(w.shop), market(w.shop, w.country)])
      const groups = below.map((c) => ({ id: c.id, categoryIds: branch(all, c.id) }))
      const [examples, counts] = m && below.length ? await Promise.all([firstOfEach(w.shop, m.region, groups, true), countOfEach(w.shop, m.region, groups)]) : [new Map<string, Product>(), new Map<string, number>()]
      return below.map((c) => ({ id: c.id, name: c.name, href: hrefOf(w, c), handle: c.handle, example: examples.get(c.id), count: counts.get(c.id) }))
    },
  }
}

/** What a page wants listed. Its address and its words come from the route, which also gives search engines theirs. */
export type Ask = {
  kind: "all" | "category" | "brand in category" | "brand" | "collection" | "seller" | "search"
  name: string
  /** The page's address inside this country's shop. */
  tail: string
  query: Query
  scope?: Scope
  /** What staff wrote about it: plain words, or a category's description as Medusa keeps it. */
  intro?: string | null; description?: string | null
  /** One line under the name, such as since when a seller sells here. */
  note?: string
  /** The category that the page is about. */
  category?: Branch
  up?: { name: string; tail: string }
  /** Links to narrower lists, for a page that isn't a category. */
  below?: Below[]
  /** The name of the price list about the same products. */
  prices?: string
}

/**
 * Everything a page with a list of products can show. Numbers and prices are ready to print, and
 * every link and form field leads to an address that `readQuery` understands. A view decides what
 * stands where; it adds no address parameter of its own, or search engines would follow it without
 * end (ENDLESS in src/seo/files.ts).
 */
export async function listFacts(w: Where, ask: Ask) {
  const { kind, name, tail, query, scope = {}, category, up, note, intro, description, prices } = ask
  const m = await market(w.shop, w.country), plain = !query.q && !isFiltered(query)
  const [found, about, near] = await Promise.all([
    m && foundFor(w, m.region, ask, scope),
    m && plain && query.page === 1 ? aboutFor(w, m.region, tail, scope, name, prices, category) : null,
    kind === "category" || kind === "all" ? kindsNear(w, category?.handle) : [],
  ])
  const below = kindsBelow(w, category?.children ?? [])
  return {
    w, kind, name, tail,
    /** What the address asks for, and whether it is the list as it is, which search engines are told about. */
    query, plain,
    /** The page above this one, as an address inside this country's shop. */
    up,
    /** The category itself, and one of its products to stand for it when staff gave no picture. */
    category: category && { id: category.id, handle: category.handle, example: async () => m ? (await firstOfEach(w.shop, m.region, [{ id: category.id, categoryIds: scope.categoryIds ?? [] }])).get(category.id) : undefined },
    /** One line that belongs right under the name. */
    note,
    /** Staff's plain words, or else a category's description, which has marks in it and is drawn with `<Description>`. */
    intro: intro || null, description: (!intro && description) || null,
    /** Narrower lists. For categories, `belowSeen` has a product and a count for each. */
    below: ask.below ?? below.links, belowSeen: below.seen,
    /** Categories to go to from here, with counts. */
    near,
    /** What is true of the whole list today, its price list and its brands. Only on the first page of the plain list. */
    about,
    /** Null where the shop has no prices for this country, and so no products. */
    found,
  }
}
export type ListPageFacts = Awaited<ReturnType<typeof listFacts>>
/** A list in a country where the shop sells, which is all that a theme is asked to draw. */
export type ListFacts = ListPageFacts & { found: Found }

async function aboutFor(w: Where, region: Region, tail: string, scope: Scope, name: string, prices?: string, category?: Branch) {
  const say = seoText(w.lang)
  const [f, l, made] = await Promise.all([factsOf(w.shop, region, scope), prices ? pricesFor(w, prices) : undefined, category ? brands(w.shop, region) : undefined])
  return {
    words: factsText(f, region.currency_code, w.lang),
    prices: l ? { name: fill(say.priceOf, { product: l.name }), href: `${w.path}/prices/${l.path}` } : null,
    /** The brands with a page of their own in this category, the largest first. `name` says what the row is. */
    brands: { name: fill(say.byBrand, { product: name }), links: (made?.inCategory.get(category!.id) ?? []).map((b): Below => ({ id: b.handle, name: b.name, href: `${w.path}${tail}/${b.handle}` })) },
  }
}

async function foundFor(w: Where, region: Region, { tail, query }: Ask, scope: Scope) {
  const { shop, lang, t } = w, here = w.path + tail, each = query.show ?? PER_PAGE, currency = region.currency_code
  const sort = query.sort ?? (query.q ? "relevance" : "newest")
  const [{ products, versions, count, facets, partly, meant }, rates] = await Promise.all([
    listing(shop, region, { q: query.q, guess: Boolean(query.q), ...scope, sort, limit: each, offset: (query.page - 1) * each, filters: asFilters(query) }), ratesFor(shop)])
  const narrowed = isNarrowed(query), filtered = isFiltered(query), last = Math.max(1, Math.ceil(count / each))
  const groups = groupsOf(w, currency, query, facets, scope)
  const to = (q: Query, rel?: string): To => ({ href: here + writeQuery(q), rel })
  const page = (n: number, near?: "prev" | "next") => to({ ...query, page: n }, [filtered && "nofollow", near].filter(Boolean).join(" ") || undefined)
  const used = inUse(query)
  const label = (f: (typeof used)[number]) => f.kind === "stock" ? t.inStock : f.kind === "sale" ? t.onSale : f.kind === "min" ? `${t.least} ${money(Number(f.value), currency, lang)}` : f.kind === "max" ? `${t.most} ${money(Number(f.value), currency, lang)}` : f.name ? `${facets.specifications.find((s) => s.key === f.name)?.name ?? f.name}: ${inWords(f.value, t)}` : f.value
  const names = { relevance: t.sort_relevance, newest: t.sort_newest, "price-asc": t.sort_price_asc, "price-desc": t.sort_price_desc, name: t.sort_name }
  // Nothing here at all, nothing for these words, or nothing with these filters: each needs other help.
  const empty = count ? null : narrowed ? "filters" as const : query.q ? "words" as const : "list" as const
  return {
    /** Whole products as Medusa gives them, with trade prices: for the server only, never for a browser component. */
    products, count,
    /** The version that the filters mean, by the product's id. A card shows and opens that one. */
    versions,
    /** How many, in words. */
    counted: `${count} ${new Intl.PluralRules(lang).select(count) === "one" ? t.result : t.results}`,
    /** What a row of products needs to print its prices. */
    selling: { w, currency, rates },
    /** Nothing has all the words of the search: these are the closest. */
    partly: partly && count > 0,
    /** Why there is nothing, and for a search what may have been meant and the main categories to go to instead. */
    empty, meant: empty === "words" ? meant.map((q) => ({ q, href: `${here}?${new URLSearchParams({ q })}`, rel: "nofollow" })) : [], instead: empty === "words" ? await mainKinds(w) : [],
    /** The page past the last one doesn't exist, and the route says so. */
    page: query.page, last,
    /** The page numbers to offer. Null is a gap. */
    pages: last > 1 ? pageNumbers(query.page, last).map((n) => n && { n, here: n === query.page, ...page(n) }) : [],
    prev: query.page > 1 ? page(query.page - 1, "prev") : null, next: query.page < last ? page(query.page + 1, "next") : null,
    /** How many on a page. Empty when the list is shorter than the least of them. */
    show: count > SHOW[0] ? SHOW.map((n) => ({ n, here: n === each, ...to({ ...query, page: 1, show: n === PER_PAGE ? undefined : n }, "nofollow") })) : [],
    /** A form with one field, `sort`. */
    sort: { action: here, now: sort, keep: keptBy({ ...query, sort: undefined, page: 1 }), choices: SORTS.filter((s) => query.q || s !== "relevance").map((value) => ({ value, name: names[value] })) },
    /** The filters as one form, or null when none would change the list. `key` changes with the address, so that boxes are drawn afresh. */
    filters: narrowed || facets.sale > 0 || groups.some((g) => g.kind === "choices") || (facets.price !== null && facets.price.min < facets.price.max)
      ? { action: here, key: writeQuery({ ...query, page: 1 }), keep: keptBy(cleared(query)), groups } : null,
    /** The filters in use, each with the list that remains when it is taken off, and the list without any. */
    used: used.map((f) => ({ name: label(f), ...to(f.without, "nofollow") })), clear: to(cleared(query), "nofollow"),
  }
}
export type Found = Awaited<ReturnType<typeof foundFor>>

const keptBy = (q: Query): Kept => [...new URLSearchParams(writeQuery(q))]

/** The groups of filters for a list, in the order most shops have them. */
export function groupsOf({ t, lang }: Pick<Where, "t" | "lang">, currency: string, query: Query, facets: Facets, scope: Scope): Group[] {
  const whole = (n: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(n)
  const total = (s: Facets["specifications"][number]) => s.values.reduce((n, v) => n + v.count, 0)
  // Specifications only make sense among products of one kind, so a list of everything doesn't offer them.
  const specs = facets.specifications.filter((s) => query.specs[s.key] || (scope.categoryIds && narrows(s.values) && s.values.every((v) => v.value.length <= TEXT && !v.value.includes("\n")))).sort((a, b) => total(b) - total(a)).slice(0, SPECS)
  // A value in use stays on the list even when nothing has it any more, so it can be taken off.
  const values = (list: { value: string; count: number }[], on: string[]): Value[] => [...list, ...on.filter((x) => !list.some((v) => v.value === x)).map((value) => ({ value, count: 0 }))]
    .map((v) => ({ ...v, name: inWords(v.value, t), on: on.includes(v.value) }))
  const { price } = facets, least = price && Math.floor(price.min), most = price && Math.ceil(price.max)
  return [
    ...(price && least !== null && most !== null ? [{ kind: "range" as const, key: "price", of: "price" as const, name: `${t.price} (${currency.toUpperCase()})`, on: query.min !== undefined || query.max !== undefined, fields: ["min", "max"] as [string, string],
      least, most, from: query.min, to: query.max, step: price.max > 20 ? 1 : "any" as const, shown: [whole(least), whole(most)] as [string, string] }] : []),
    ...(facets.brands.length > 1 || query.brands.length > 0 ? [{ kind: "choices" as const, key: "brand", name: t.brand, on: query.brands.length > 0, field: "brand", colours: false, values: values(facets.brands, query.brands) }] : []),
    ...specs.map((s) => ({ kind: "choices" as const, key: specField(s.key), name: s.name, on: Boolean(query.specs[s.key]), field: specField(s.key), colours: isColour(s.name), values: values(s.values, query.specs[s.key] ?? []) })),
    { kind: "switches", key: "availability", name: t.availability, on: query.inStock || Boolean(query.sale), lines: [
      { field: "stock", value: "1", name: t.onlyInStock, on: query.inStock },
      ...(facets.sale > 0 || query.sale ? [{ field: "sale", value: "1", name: t.onSale, on: Boolean(query.sale), count: facets.sale }] : []),
    ] },
  ]
}
