import Link from "next/link"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import { type Facets, listing } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { ListingData } from "@/seo/structured"
import { Icon } from "../icons"
import { FilterForm, ListFrame } from "./filter-form"
import { asFilters, cleared, inUse, isFiltered, isNarrowed, pageNumbers, type Query, SORTS, specField, writeQuery } from "./query"
import { Products } from "./product-card"

const PER_PAGE = 24
type Where = ReturnType<typeof place>
type Scope = { categoryIds?: string[]; collectionId?: string }
/** So many specifications have a filter, those most products carry first. */
const SPECS = 6

/** A list of products with its filters, sorting and pages. Categories, collections, search and all products use it. */
export async function Listing({ w, tail, title, query, scope = {}, nothing }: { w: Where; tail: string; title: string; query: Query; scope?: Scope; nothing?: ReactNode }) {
  const { shop, country, lang, t } = w, here = w.path + tail
  const [m, rates] = await Promise.all([market(shop, country), ratesFor(shop)])
  if (!m) return <div className="nothing"><p>{t.empty}</p></div>
  const currency = m.region.currency_code
  const found = await listing(shop, m.region, {
    q: query.q, ...scope, sort: query.sort ?? (query.q ? "relevance" : "newest"), limit: PER_PAGE, offset: (query.page - 1) * PER_PAGE,
    filters: asFilters(query),
  })
  const { products, count, facets, partly } = found
  const total = (s: Facets["specifications"][number]) => s.values.reduce((n, v) => n + v.count, 0)
  // Specifications only make sense among products of one kind, so a list of everything doesn't offer them.
  const specs = facets.specifications.filter((s) => query.specs[s.name] || (scope.categoryIds && s.values.length > 1)).sort((a, b) => total(b) - total(a)).slice(0, SPECS)
  const last = Math.max(1, Math.ceil(count / PER_PAGE))
  // A page past the end doesn't exist, and must say so to search engines.
  if (query.page > last) notFound()
  const narrowed = isNarrowed(query)
  const filterable = narrowed || facets.brands.length > 1 || specs.length > 0 || (facets.price !== null && facets.price.min < facets.price.max)
  const link = (q: Query) => here + writeQuery(q)
  const label = (f: ReturnType<typeof inUse>[number]) => f.kind === "stock" ? t.inStock : f.kind === "min" ? `${t.least} ${money(Number(f.value), currency, lang)}` : f.kind === "max" ? `${t.most} ${money(Number(f.value), currency, lang)}` : f.name ? `${f.name}: ${f.value}` : f.value
  if (!count && !narrowed) return nothing ?? <div className="nothing"><p>{t.empty}</p></div>

  return <>
    {partly && count > 0 && <p>{t.closest}</p>}
    {!query.q && !isFiltered(query) && <ListingData where={w} tail={tail} title={title} products={products} start={(query.page - 1) * PER_PAGE + 1} />}
    <ListFrame className={filterable ? "list with" : "list"}>
    {filterable && <Filters w={w} here={here} query={query} currency={currency} facets={{ ...facets, specifications: specs }} />}
    <div>
      <div className="tools">
        <p className="soft" role="status">{count} {t.results}</p>
        <div className="row">
          {filterable && <button type="button" className="quiet open" popoverTarget="filters"><Icon name="filter" />{t.filters}{narrowed && ` (${inUse(query).length})`}</button>}
          <Sorting w={w} here={here} query={query} />
        </div>
      </div>
      {narrowed && <ul className="used">
        {inUse(query).map((f, i) => <li key={i}><Link rel="nofollow" prefetch={false} scroll={false} href={link(f.without)}><span className="unseen">{t.takeOff} </span>{label(f)}<Icon name="close" /></Link></li>)}
        <li><Link rel="nofollow" prefetch={false} scroll={false} href={link(cleared(query))}>{t.clearAll}</Link></li>
      </ul>}
      {count === 0 && <div className="nothing"><p>{t.noneFiltered}</p><p><Link className="button" rel="nofollow" prefetch={false} href={link(cleared(query))}>{t.clearAll}</Link></p></div>}
      <h2 className="unseen">{t.products}</h2>
      <Products list={products} w={w} currency={currency} rates={rates} first />
      {last > 1 && <nav className="pages" aria-label={t.pages}>
        {query.page > 1 && <a rel={isFiltered(query) ? "nofollow prev" : "prev"} href={link({ ...query, page: query.page - 1 })}>{t.prev}</a>}
        {pageNumbers(query.page, last).map((n, i) => n === null ? <span key={`gap${i}`} aria-hidden>…</span>
          : n === query.page ? <span key={n} aria-current="page"><span className="unseen">{t.page} </span>{n}</span>
          : <a key={n} rel={isFiltered(query) ? "nofollow" : undefined} href={link({ ...query, page: n })}><span className="unseen">{t.page} </span>{n}</a>)}
        {query.page < last && <a rel={isFiltered(query) ? "nofollow next" : "next"} href={link({ ...query, page: query.page + 1 })}>{t.nextPage}</a>}
      </nav>}
    </div>
    </ListFrame>
  </>
}

/** What a form doesn't ask about but must keep. */
function Kept({ query, but }: { query: Query; but: "sort" | "filters" }) {
  const pairs = [...new URLSearchParams(writeQuery(but === "sort" ? { ...query, sort: undefined, page: 1 } : cleared(query)))]
  return pairs.map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)
}

function Sorting({ w: { t }, here, query }: { w: Where; here: string; query: Query }) {
  const names = { relevance: t.sort_relevance, newest: t.sort_newest, "price-asc": t.sort_price_asc, "price-desc": t.sort_price_desc, name: t.sort_name }
  return <FilterForm action={here} eager>
    <Kept query={query} but="sort" />
    <select key={query.sort} name="sort" aria-label={t.sort} defaultValue={query.sort ?? (query.q ? "relevance" : "newest")}>
      {SORTS.filter((s) => query.q || s !== "relevance").map((s) => <option key={s} value={s}>{names[s]}</option>)}
    </select>
    <noscript><button>{t.go}</button></noscript>
  </FilterForm>
}

function Filters({ w: { t, lang }, here, query, currency, facets }: { w: Where; here: string; query: Query; currency: string; facets: Facets }) {
  const Ticks = ({ name, values, on }: { name: string; values: { value: string; count: number }[]; on: string[] }) => {
    // A value in use stays on the list even when nothing has it any more, so it can be taken off.
    const all = [...values, ...on.filter((x) => !values.some((v) => v.value === x)).map((value) => ({ value, count: 0 }))]
    return <div className="many">{all.map((v) => <label className="tick" key={v.value}>
      <input type="checkbox" name={name} value={v.value} defaultChecked={on.includes(v.value)} /><span>{v.value}</span><span className="soft">{v.count}</span>
    </label>)}</div>
  }
  const step = facets.price && facets.price.max > 20 ? 1 : "any"
  return <div id="filters" className="filters" popover="auto" role="region" aria-label={t.filters}>
    <div className="sheethead"><h2>{t.filters}</h2><button type="button" className="plain" popoverTarget="filters" popoverTargetAction="hide">{t.close}</button></div>
    {/* The key draws the boxes afresh when the address changes, so they always show what is applied. */}
    <FilterForm key={writeQuery({ ...query, page: 1 })} action={here}>
      <Kept query={query} but="filters" />
      <fieldset><legend>{t.availability}</legend><label className="tick"><input type="checkbox" name="stock" value="1" defaultChecked={query.inStock} /><span>{t.onlyInStock}</span></label></fieldset>
      {facets.price && <fieldset><legend>{t.price} ({currency.toUpperCase()})</legend><div className="range">
        <label><span className="soft">{t.least}</span><input type="number" name="min" min={0} step={step} inputMode="decimal" defaultValue={query.min} placeholder={new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(Math.floor(facets.price.min))} /></label>
        <label><span className="soft">{t.most}</span><input type="number" name="max" min={0} step={step} inputMode="decimal" defaultValue={query.max} placeholder={new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(Math.ceil(facets.price.max))} /></label>
      </div></fieldset>}
      {(facets.brands.length > 1 || query.brands.length > 0) && <fieldset><legend>{t.brand}</legend><Ticks name="brand" values={facets.brands} on={query.brands} /></fieldset>}
      {facets.specifications.map((s) => <fieldset key={s.name}><legend>{s.name}</legend><Ticks name={specField(s.name)} values={s.values} on={query.specs[s.name] ?? []} /></fieldset>)}
      <div className="go"><button>{t.apply}</button></div>
    </FilterForm>
  </div>
}
