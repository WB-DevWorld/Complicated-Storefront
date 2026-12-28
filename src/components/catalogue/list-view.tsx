import Link from "next/link"
import type { ReactNode } from "react"
import type { Below, Found, Group, Kept, ListPageFacts } from "@/commerce/list"
import type { place } from "@/lib/page"
import { Away } from "../away"
import { partsOf } from "../designs"
import { listOf } from "../designs/shared"
import { Icon } from "../icons"
import { Pending } from "../pending"
import { NotHere } from "../wanted"
import { Columns } from "./columns"
import { Description } from "./description"
import { FilterForm, ListFrame } from "./filter-form"
import { KindsBelow } from "./near"
import { NewRow } from "./new-row"
import { Products } from "./product-card"
import { Range } from "./range"
import { StillNot } from "./still-not"
import { Swatch } from "./swatch"

type Where = ReturnType<typeof place>
/** A longer group gets a box to find a value in it. */
const MANY = 10
/** So many of a category's brands stand in the row, and so many categories are offered when a search finds nothing. */
const BRANDS = 24, KINDS = 8

/**
 * The usual page with a list of products, for every design whose theme doesn't draw its own: categories, brands,
 * collections, search and all products. In some designs its name is in the bar above the products, and what is
 * said about it comes after them, so that the products begin on the first screen of a phone.
 */
export async function ListView({ facts, children }: { facts: ListPageFacts; /** What else a search found, right after the products. */ children?: ReactNode }) {
  const { w, kind, name, category, up, found } = facts, look = listOf(w.shop.brand.design), { CategoryTop, Shelf } = partsOf(w.shop)
  // A seller's page is about the seller first, so its name and words stand above the products in every design.
  const { titled, after } = kind === "seller" ? { titled: false, after: false } : look
  const top = category && CategoryTop ? <CategoryTop w={w} handle={category.handle} title={name} example={await category.example()} up={up} /> : <h1>{name}</h1>
  const intro = facts.intro ? <div className="intro"><p>{facts.intro}</p></div> : facts.description && <div className="intro"><Description source={facts.description} /></div>
  const about = <About facts={facts} />, heading = titled ? <h1>{name}</h1> : null
  return <>
    {!titled && <>{top}{facts.note && <p className="soft">{facts.note}</p>}{intro}</>}
    {kind === "category" ? <KindsBelow w={w} links={facts.below} seen={facts.belowSeen} />
      : (kind === "all" || kind === "search") && Shelf ? <Shelf w={w} />
      : facts.below.length > 0 && <ul className="subs"><Links list={facts.below} /></ul>}
    {!after && about}
    {!found ? <>{heading}<Away w={w} tail={facts.tail} /></>
      : found.empty === "words" ? <>{heading}<div className="nothing">
        <h2>{w.t.noneFor} “{facts.query.q}”</h2>
        {found.meant.length > 0 && <p className="row meant"><span>{w.t.didYouMean}</span>{found.meant.map(({ q, ...to }) => <Link key={q} className="button" {...to} prefetch={false}>{q}</Link>)}</p>}
        <p>{w.t.tryThis}</p><MainKinds w={w} list={found.instead} /><StillNot w={w} q={facts.query.q!} />
      </div><NewRow w={w} /></>
      : found.empty === "list" ? <>{heading}<div className="nothing"><p>{w.t.empty}</p></div></>
      : <List w={w} found={found} near={facts.near} heading={heading} q={facts.query.q} />}
    {children}
    {(titled || after) && <div className="said-after">{titled && intro}{after && about}</div>}
  </>
}

const Links = ({ list }: { list: Below[] }) => list.map((x) => <li key={x.id}><Link href={x.href} prefetch={false}>{x.name}<Pending /></Link></li>)

/** Ways on for somebody who has found nothing, or not looked yet. */
export function MainKinds({ w: { path, t }, list }: { w: Where; list: Below[] }) {
  return <p className="row">{list.slice(0, KINDS).map((c) => <Link key={c.id} className="button quiet" href={c.href} prefetch={false}>{c.name}</Link>)}
    <Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></p>
}

/** What this list holds today, in words, for people and for the machines that answer their questions. */
function About({ facts: { about } }: { facts: ListPageFacts }) {
  return about && <>
    {about.words && <p className="soft">{about.words}</p>}
    {about.prices && <p><Link href={about.prices.href} prefetch={false}>{about.prices.name}<Pending /></Link></p>}
    {about.brands.links.length > 0 && <nav aria-label={about.brands.name}><ul className="subs"><Links list={about.brands.links.slice(0, BRANDS)} /></ul></nav>}
  </>
}

function List({ w, found, near, heading, q }: { w: Where; q?: string; found: Found; near: ListPageFacts["near"]; heading: ReactNode }) {
  const { t, shop } = w, { products, filters, used, clear, pages, prev, next, show } = found, look = listOf(shop.brand.design)
  return <>
    {found.partly && <><p>{t.closest}</p><NotHere w={w} what={q} /></>}
    <ListFrame className={filters ? `list with${look.above ? " above" : ""}` : "list"}>
    {filters && <Filters w={w} filters={filters} near={near} folded={look.folded} />}
    <div>
      <div className="tools">
        {heading}<p className="soft" role="status">{found.counted}</p>
        <div className="row">
          {show.length > 0 && <p className="each"><span>{t.show}: </span>{show.map(({ n, here, ...to }) => here ? <span key={n} aria-current="true">{n}</span> : <Link key={n} {...to} prefetch={false} scroll={false}>{n}<Pending /></Link>)}</p>}
          <Columns shop={shop.id} offer={look.columns} words={t.inRow} />
          {filters && <button type="button" className="quiet open" popoverTarget="filters"><Icon name="filter" />{t.filters}{used.length > 0 && ` (${used.length})`}</button>}
          <Sorting w={w} sort={found.sort} />
        </div>
      </div>
      {used.length > 0 && <ul className="used">
        {used.map(({ name, ...to }, i) => <li key={i}><Link {...to} prefetch={false} scroll={false}><span className="unseen">{t.takeOff} </span>{name}<Icon name="close" /></Link></li>)}
        <li><Link {...clear} prefetch={false} scroll={false}>{t.clearAll}</Link></li>
      </ul>}
      {found.empty && <div className="nothing"><p>{t.noneFiltered}</p><p><Link className="button" {...clear} prefetch={false}>{t.clearAll}</Link></p></div>}
      <h2 className="unseen">{t.products}</h2>
      <Products list={products} versions={found.versions} {...found.selling} first />
      {pages.length > 0 && <nav className="pages" aria-label={t.pages}>
        {prev && <a {...prev}>{t.prev}</a>}
        {pages.map((p, i) => !p ? <span key={`gap${i}`} aria-hidden>…</span>
          : p.here ? <span key={p.n} aria-current="page"><span className="unseen">{t.page} </span>{p.n}</span>
          : <a key={p.n} rel={p.rel} href={p.href}><span className="unseen">{t.page} </span>{p.n}</a>)}
        {next && <a {...next}>{t.nextPage}</a>}
      </nav>}
    </div>
    </ListFrame>
  </>
}

const Hidden = ({ keep }: { keep: Kept }) => keep.map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)

function Sorting({ w: { t }, sort }: { w: Where; sort: Found["sort"] }) {
  return <FilterForm action={sort.action} eager>
    <Hidden keep={sort.keep} />
    <select key={sort.now} name="sort" aria-label={t.sort} defaultValue={sort.now}>
      {sort.choices.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}
    </select>
    <noscript><button>{t.go}</button></noscript>
  </FilterForm>
}

function Filters({ w: { t }, filters, near, folded }: { w: Where; filters: NonNullable<Found["filters"]>; near: ListPageFacts["near"]; folded?: boolean }) {
  return <div id="filters" className="filters" popover="auto" role="region" aria-label={t.filters}>
    <div className="sheethead"><h2>{t.filters}</h2><button type="button" className="plain" popoverTarget="filters" popoverTargetAction="hide">{t.close}</button></div>
    {near.length > 0 && <nav className="near" aria-label={t.categories}><h2>{t.categories}</h2><ul>{near.map((k) => <li key={k.id}><Link href={k.href} prefetch={false} aria-current={k.here ? "page" : undefined}>{k.name}<span className="soft">{k.count}</span><Pending /></Link></li>)}</ul></nav>}
    {/* The key draws the boxes afresh when the address changes, so they always show what is applied. */}
    <FilterForm key={filters.key} action={filters.action}>
      <Hidden keep={filters.keep} />
      {filters.groups.map((g) => <details key={g.key} className="part" open={!folded || g.on}><summary>{g.name}<Icon name="next" /></summary><div role="group" aria-label={g.name}><Answers t={t} group={g} /></div></details>)}
      <div className="go"><button>{t.apply}</button></div>
    </FilterForm>
  </div>
}
function Answers({ t, group: g }: { t: Where["t"]; group: Group }) {
  switch (g.kind) {
    case "range": return <Range min={g.least} max={g.most} from={g.from} to={g.to} step={g.step} shown={g.shown} words={{ least: t.least, most: t.most, price: g.of === "price" ? t.price : g.name, apply: t.filter }} />
    case "switches": return g.lines.map((x) => <label className="tick" key={x.field}><input type="checkbox" name={x.field} value={x.value} defaultChecked={x.on} /><span>{x.name}</span>{x.count !== undefined && <span className="soft">{x.count}</span>}</label>)
    case "choices": return <>{g.values.length > MANY && <input type="search" className="narrow" data-narrow="" aria-label={`${t.findIn} ${g.name}`} placeholder={`${t.findIn} ${g.name}`} />}
      <div className="many">{g.values.map((v) => <label className="tick" key={v.value}>
        <input type="checkbox" name={g.field} value={v.value} defaultChecked={v.on} />{g.colours && <Swatch value={v.value} />}<span>{v.name}</span><span className="soft">{v.count}</span>
      </label>)}</div></>
  }
}
