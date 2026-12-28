import Link from "next/link"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import { type Facets, inWords, listing, narrows, type Scope } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { ListingData } from "@/seo/structured"
import { listOf } from "../designs/shared"
import { Icon } from "../icons"
import { Pending } from "../pending"
import { Columns } from "./columns"
import { FilterForm, ListFrame } from "./filter-form"
import { Away } from "../away"
import { NotHere } from "../wanted"
import type { Kind } from "./near"
import { Range } from "./range"
import { isColour, Swatch } from "./swatch"
import { asFilters, cleared, inUse, isFiltered, isNarrowed, pageNumbers, PER_PAGE, type Query, SHOW, SORTS, specField, writeQuery } from "./query"
import { Products } from "./product-card"

type Where = ReturnType<typeof place>
/** So many specifications have a filter, those most products carry first. */
const SPECS = 6
/** Longer than this it is a text to read, such as ingredients or measures, and nothing to tick. */
const TEXT = 80
/** A longer group gets a box to find a value in it. */
const MANY = 10

/** A list of products with its filters, sorting and pages. Categories, collections, search and all products use it. */
export async function Listing({ w, tail, title, query, heading, scope = {}, near = [], nothing, counted }: { w: Where; tail: string; title: string; /** The page's name, for a design that shows it in the bar above the products. The page draws it otherwise (list-page.tsx). */ heading?: string; query: Query; scope?: Scope; /** Categories to go to from here. */ near?: Kind[]; /** Shown when a list is empty. Hears what a search may have meant. */ nothing?: (meant: string[]) => ReactNode; /** Hears how many products there are. */ counted?: (count: number) => Promise<void> }) {
  const { shop, country, lang, t } = w, here = w.path + tail, look = listOf(shop.brand.design), each = query.show ?? PER_PAGE
  const name = look.titled && heading ? <h1>{heading}</h1> : null
  const [m, rates] = await Promise.all([market(shop, country), ratesFor(shop)])
  if (!m) return <>{name}<Away w={w} tail={tail} /></>
  const currency = m.region.currency_code
  const found = await listing(shop, m.region, {
    q: query.q, guess: Boolean(nothing), ...scope, sort: query.sort ?? (query.q ? "relevance" : "newest"), limit: each, offset: (query.page - 1) * each,
    filters: asFilters(query),
  })
  const { products, versions, count, facets, partly } = found
  await counted?.(count)
  const total = (s: Facets["specifications"][number]) => s.values.reduce((n, v) => n + v.count, 0)
  // Specifications only make sense among products of one kind, so a list of everything doesn't offer them.
  const specs = facets.specifications.filter((s) => query.specs[s.key] || (scope.categoryIds && narrows(s.values) && s.values.every((v) => v.value.length <= TEXT && !v.value.includes("\n")))).sort((a, b) => total(b) - total(a)).slice(0, SPECS)
  const last = Math.max(1, Math.ceil(count / each))
  // A page past the end doesn't exist, and must say so to search engines.
  if (query.page > last) notFound()
  const narrowed = isNarrowed(query)
  const filterable = narrowed || facets.sale > 0 || facets.brands.length > 1 || specs.length > 0 || (facets.price !== null && facets.price.min < facets.price.max)
  const link = (q: Query) => here + writeQuery(q)
  const label = (f: ReturnType<typeof inUse>[number]) => f.kind === "stock" ? t.inStock : f.kind === "sale" ? t.onSale : f.kind === "min" ? `${t.least} ${money(Number(f.value), currency, lang)}` : f.kind === "max" ? `${t.most} ${money(Number(f.value), currency, lang)}` : f.name ? `${facets.specifications.find((s) => s.key === f.name)?.name ?? f.name}: ${inWords(f.value, t)}` : f.value
  if (!count && !narrowed) return <>{name}{nothing?.(found.meant) ?? <div className="nothing"><p>{t.empty}</p></div>}</>

  return <>
    {partly && count > 0 && <><p>{t.closest}</p><NotHere w={w} what={query.q} /></>}
    {!query.q && !isFiltered(query) && <ListingData where={w} tail={tail} title={title} products={products} start={(query.page - 1) * PER_PAGE + 1} />}
    <ListFrame className={filterable ? `list with${look.above ? " above" : ""}` : "list"}>
    {filterable && <Filters w={w} here={here} query={query} currency={currency} facets={{ ...facets, specifications: specs }} near={near} folded={look.folded} />}
    <div>
      <div className="tools">
        {name}<p className="soft" role="status">{count} {new Intl.PluralRules(lang).select(count) === "one" ? t.result : t.results}</p>
        <div className="row">
          {count > SHOW[0] && <p className="each"><span>{t.show}: </span>{SHOW.map((n) => n === each ? <span key={n} aria-current="true">{n}</span> : <Link key={n} rel="nofollow" prefetch={false} scroll={false} href={link({ ...query, page: 1, show: n === PER_PAGE ? undefined : n })}>{n}<Pending /></Link>)}</p>}
          <Columns shop={shop.id} offer={look.columns} words={t.inRow} />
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
      <Products list={products} versions={versions} w={w} currency={currency} rates={rates} first />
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

function Filters({ w: { t, lang }, here, query, currency, facets, near, folded }: { w: Where; here: string; query: Query; currency: string; facets: Facets; near: Kind[]; folded?: boolean }) {
  const whole = (n: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(n)
  const Part = ({ name, on, children }: { name: string; on: boolean; children: ReactNode }) => <details className="part" open={!folded || on}><summary>{name}<Icon name="next" /></summary><div role="group" aria-label={name}>{children}</div></details>
  const Ticks = ({ group, name, values, on }: { group: string; name: string; values: { value: string; count: number }[]; on: string[] }) => {
    // A value in use stays on the list even when nothing has it any more, so it can be taken off.
    const all = [...values, ...on.filter((x) => !values.some((v) => v.value === x)).map((value) => ({ value, count: 0 }))]
    return <>{all.length > MANY && <input type="search" className="narrow" data-narrow="" aria-label={`${t.findIn} ${group}`} placeholder={`${t.findIn} ${group}`} />}
      <div className="many">{all.map((v) => <label className="tick" key={v.value}>
        <input type="checkbox" name={name} value={v.value} defaultChecked={on.includes(v.value)} />{isColour(group) && <Swatch value={v.value} />}<span>{inWords(v.value, t)}</span><span className="soft">{v.count}</span>
      </label>)}</div></>
  }
  const { price } = facets
  return <div id="filters" className="filters" popover="auto" role="region" aria-label={t.filters}>
    <div className="sheethead"><h2>{t.filters}</h2><button type="button" className="plain" popoverTarget="filters" popoverTargetAction="hide">{t.close}</button></div>
    {near.length > 0 && <nav className="near" aria-label={t.categories}><h2>{t.categories}</h2><ul>{near.map((k) => <li key={k.id}><Link href={k.href} prefetch={false} aria-current={k.here ? "page" : undefined}>{k.name}<span className="soft">{k.count}</span><Pending /></Link></li>)}</ul></nav>}
    {/* The key draws the boxes afresh when the address changes, so they always show what is applied. */}
    <FilterForm key={writeQuery({ ...query, page: 1 })} action={here}>
      <Kept query={query} but="filters" />
      {price && <Part name={`${t.price} (${currency.toUpperCase()})`} on={query.min !== undefined || query.max !== undefined}>
        <Range min={Math.floor(price.min)} max={Math.ceil(price.max)} from={query.min} to={query.max} step={price.max > 20 ? 1 : "any"} shown={[whole(Math.floor(price.min)), whole(Math.ceil(price.max))]} words={{ least: t.least, most: t.most, price: t.price, apply: t.filter }} /></Part>}
      {(facets.brands.length > 1 || query.brands.length > 0) && <Part name={t.brand} on={query.brands.length > 0}><Ticks group={t.brand} name="brand" values={facets.brands} on={query.brands} /></Part>}
      {facets.specifications.map((s) => <Part key={s.key} name={s.name} on={Boolean(query.specs[s.key])}><Ticks group={s.name} name={specField(s.key)} values={s.values} on={query.specs[s.key] ?? []} /></Part>)}
      <Part name={t.availability} on={query.inStock || Boolean(query.sale)}><label className="tick"><input type="checkbox" name="stock" value="1" defaultChecked={query.inStock} /><span>{t.onlyInStock}</span></label>
        {(facets.sale > 0 || query.sale) && <label className="tick"><input type="checkbox" name="sale" value="1" defaultChecked={query.sale} /><span>{t.onSale}</span><span className="soft">{facets.sale}</span></label>}</Part>
      <div className="go"><button>{t.apply}</button></div>
    </FilterForm>
  </div>
}
