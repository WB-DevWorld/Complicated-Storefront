import Link from "next/link"
import type { ReactNode } from "react"
import type { Below, Found, Group, Kept, ListFacts } from "@/commerce/list"
import { Icon, Pending } from "@/components"
import { Columns } from "@/components/catalogue/columns"
import { Description } from "@/components/catalogue/description"
import { FilterForm, ListFrame } from "@/components/catalogue/filter-form"
import { NewRow } from "@/components/catalogue/new-row"
import { PER_PAGE } from "@/components/catalogue/query"
import { Range } from "@/components/catalogue/range"
import { StillNot } from "@/components/catalogue/still-not"
import { Swatch } from "@/components/catalogue/swatch"
import { NotHere } from "@/components/wanted"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import { Pieces } from "./card"
import type { StudioSettings } from "./settings"
import { studioText } from "./text"

type Where = ListFacts["w"]
type Words = Where["t"]
/** A longer group gets a box to find a value in it. */
const MANY = 10
/** Brands of a category, and categories offered when a search finds nothing. */
const BRANDS = 24, KINDS = 8

/** Categories, brands, collections, sellers, search and all products: the name on a band with a picture, what is under it as round pictures, and the filters on a white card beside the products. */
export async function StudioList({ facts, settings }: { facts: ListFacts; settings: StudioSettings }) {
  const { w, found } = facts
  return <>
    <Band facts={facts} />
    <Under facts={facts} pictured={settings.rooms} />
    {found.empty === "words" ? <Unfound w={w} found={found} q={facts.query.q!} />
      : found.empty === "list" ? <section className="lostpage"><p>{w.t.empty}</p><p><Link className="button" href={`${w.path}/products`} prefetch={false}>{w.t.allProducts}</Link></p></section>
      : <Shop facts={facts} row={settings.row} />}
    <Told facts={facts} />
  </>
}

/** Staff's picture of the category or brand, or else one of the products, stands on the band. A search has only its words. */
async function pictureOf({ w, kind, category, tail, found }: ListFacts) {
  if (category) return pictureFor(w.shop, w.lang, "category", category.handle, await category.example())
  if (kind === "search" || kind === "seller") return undefined
  const own = kind === "brand" || kind === "collection" ? pictureFor(w.shop, w.lang, kind, decodeURIComponent(tail.split("/").at(-1)!)) : undefined
  return own ?? found.products.map((p) => picturesOf(p, null, w.shop)[0]).find(Boolean)
}
async function Band({ facts }: { facts: ListFacts }) {
  const { w, name, up, note, intro } = facts, picture = await pictureOf(facts)
  return <header className="band"><div className="wrap">
    {up && <Link className="up" href={w.path + up.tail} prefetch={false} aria-label={up.name}><Icon name="next" /><Pending /></Link>}
    <div><h1>{name}</h1>{note && <p>{note}</p>}{intro && <p>{intro}</p>}</div>
    {picture && <span className="blob"><Picture picture={picture} alt="" sizes="(min-width: 900px) 20rem, 6rem" /></span>}
  </div></header>
}

const Links = ({ list }: { list: Below[] }) => list.map((x) => <li key={x.id}><Link href={x.href} prefetch={false}>{x.name}<Pending /></Link></li>)
/** The narrower lists: for a category each with a round picture, for other pages as words. */
async function Under({ facts: { w, kind, below, belowSeen }, pictured }: { facts: ListFacts; pictured: boolean }) {
  if (!below.length) return null
  if (kind !== "category" || !pictured) return <ul className="subs"><Links list={below} /></ul>
  return <nav className="rooms" aria-label={w.t.categories}><ul>{(await belowSeen()).map((c) => <li key={c.id}><Link href={c.href} prefetch={false}>
    <span><Picture picture={pictureFor(w.shop, w.lang, "category", c.handle, c.example)} alt="" sizes="8rem" /></span>
    <strong>{c.name}</strong>{c.count !== undefined && <small>{studioText(w.lang).products(c.count)}</small>}<Pending />
  </Link></li>)}</ul></nav>
}

function Shop({ facts: { w, found, near, below, query }, row }: { facts: ListFacts; row: StudioSettings["row"] }) {
  const { t, shop } = w, { filters, count, page, last } = found, each = query.show ?? PER_PAGE
  return <ListFrame className={`list studiolist row${row}${filters ? " with" : ""}`}>
    {filters && <Filters t={t} filters={filters} /* What is under the category stands above already. */ near={below.length ? [] : near} />}
    <section className="shown" aria-label={t.products}>
      <div className="tools">
        {/* From the address and not from the products: one that left the shop a moment ago makes a page shorter. */}
        <p role="status">{last > 1 && <>{studioText(w.lang).range((page - 1) * each + 1, Math.min(page * each, count))} </>}{found.counted}</p>
        <Tools t={t} shop={shop.id} found={found} />
      </div>
      <Used t={t} found={found} />
      {found.partly && <div className="nearly"><p>{t.closest}</p><NotHere w={w} what={query.q} /></div>}
      {found.empty ? <div className="lostpage"><p>{t.noneFiltered}</p><p><Link className="button" {...found.clear} prefetch={false}>{t.clearAll}</Link></p></div>
        : <><h2 className="unseen">{t.products}</h2><Pieces list={found.products} versions={found.versions} {...found.selling} first /></>}
      <Turn t={t} found={found} />
    </section>
  </ListFrame>
}

const Hidden = ({ keep }: { keep: Kept }) => keep.map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)
/** How the list is shown. On a phone the filters and the order stay under the header while the products go by. */
function Tools({ t, shop, found: { filters, used, show, sort } }: { t: Words; shop: string; found: Found }) {
  return <>
    {filters && <button type="button" className="quiet open" popoverTarget="filters"><Icon name="filter" />{t.filters}{used.length > 0 && ` (${used.length})`}</button>}
    {show.length > 0 && <p className="each"><b>{t.show}: </b>{show.map(({ n, here, ...to }) => here ? <span key={n} aria-current="true">{n}</span> : <Link key={n} {...to} prefetch={false} scroll={false}>{n}<Pending /></Link>)}</p>}
    <Columns shop={shop} offer={[2, 3, 4]} words={t.inRow} />
    <FilterForm action={sort.action} eager>
      <Hidden keep={sort.keep} />
      <select key={sort.now} name="sort" aria-label={t.sort} defaultValue={sort.now}>{sort.choices.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}</select>
      <noscript><button>{t.go}</button></noscript>
    </FilterForm>
  </>
}

/** The filters in use, each to be taken off. */
function Used({ t, found: { used, clear } }: { t: Words; found: Found }) {
  return used.length > 0 && <ul className="used">
    {used.map(({ name, ...to }, i) => <li key={i}><Link {...to} prefetch={false} scroll={false}><span className="unseen">{t.takeOff} </span>{name}<Icon name="close" /></Link></li>)}
    <li><Link {...clear} prefetch={false} scroll={false}>{t.clearAll}</Link></li>
  </ul>
}

function Turn({ t, found: { pages, prev, next } }: { t: Words; found: Found }) {
  return pages.length > 0 && <nav className="pages" aria-label={t.pages}>
    {prev && <a {...prev}>{t.prev}</a>}
    {pages.map((p, i) => !p ? <span key={`gap${i}`} aria-hidden>…</span>
      : p.here ? <span key={p.n} aria-current="page"><span className="unseen">{t.page} </span>{p.n}</span>
      : <a key={p.n} rel={p.rel} href={p.href}><span className="unseen">{t.page} </span>{p.n}</a>)}
    {next && <a {...next}>{t.nextPage}</a>}
  </nav>
}

/** Beside the products on a wide screen, a sheet over them on a smaller one. */
function Filters({ t, filters, near }: { t: Words; filters: NonNullable<Found["filters"]>; near: ListFacts["near"] }) {
  return <aside id="filters" className="filters" popover="auto" aria-label={t.filters}>
    <div className="sheethead"><h2>{t.filters}</h2><button type="button" className="plain" popoverTarget="filters" popoverTargetAction="hide">{t.close}</button></div>
    {near.length > 0 && <nav className="near" aria-label={t.categories}><h2>{t.categories}</h2><ul>{near.map((k) => <li key={k.id}><Link href={k.href} prefetch={false} aria-current={k.here ? "page" : undefined}>{k.name}<small>{k.count}</small><Pending /></Link></li>)}</ul></nav>}
    {/* The key draws the boxes afresh when the address changes, so they always show what is applied. */}
    <FilterForm key={filters.key} action={filters.action}>
      <Hidden keep={filters.keep} />
      {filters.groups.map((g) => <details key={g.key} className="part" open><summary>{g.name}<Icon name="next" /></summary><div role="group" aria-label={g.name}><Answers t={t} group={g} /></div></details>)}
      <p className="go"><button>{t.apply}</button></p>
    </FilterForm>
  </aside>
}
function Answers({ t, group: g }: { t: Words; group: Group }): ReactNode {
  if (g.kind === "range") return <Range min={g.least} max={g.most} from={g.from} to={g.to} step={g.step} shown={g.shown} words={{ least: t.least, most: t.most, price: g.of === "price" ? t.price : g.name, apply: t.filter }} />
  if (g.kind === "switches") return g.lines.map((x) => <label className="tick" key={x.field}><input type="checkbox" name={x.field} value={x.value} defaultChecked={x.on} /><span>{x.name}</span>{x.count !== undefined && <small>{x.count}</small>}</label>)
  return <>{g.values.length > MANY && <input type="search" className="narrow" data-narrow="" aria-label={`${t.findIn} ${g.name}`} placeholder={`${t.findIn} ${g.name}`} />}
    <div className="many">{g.values.map((v) => <label className="tick" key={v.value}>
      <input type="checkbox" name={g.field} value={v.value} defaultChecked={v.on} />{g.colours && <Swatch value={v.value} />}<span>{v.name}</span><small>{v.count}</small>
    </label>)}</div></>
}

/** After the products, on a white sheet: what staff wrote and what is true of the list today, with the category's brands beside it. */
function Told({ facts: { w, description, about } }: { facts: ListFacts }) {
  const makers = about?.brands.links.slice(0, BRANDS) ?? []
  if (!description && !about?.words && !about?.prices && !makers.length) return null
  return <section className="toldhere" aria-labelledby="toldhere">
    <div><h2 id="toldhere">{studioText(w.lang).aboutList}</h2>
      {description && <Description source={description} />}
      {about?.words && <p>{about.words}</p>}
      {about?.prices && <p><Link className="button quiet" href={about.prices.href} prefetch={false}>{about.prices.name}<Pending /></Link></p>}
    </div>
    {makers.length > 0 && <nav aria-label={about!.brands.name}><h3>{about!.brands.name}</h3><ul className="subs"><Links list={makers} /></ul></nav>}
  </section>
}

/** A search that found nothing: what may have been meant, where to look instead, and how to ask. */
function Unfound({ w, found, q }: { w: Where; found: Found; q: string }) {
  const { t, path } = w
  return <><section className="lostpage">
    <h2>{t.noneFor} “{q}”</h2>
    {found.meant.length > 0 && <p className="row meant"><span>{t.didYouMean}</span>{found.meant.map(({ q, ...to }) => <Link key={q} className="button" {...to} prefetch={false}>{q}</Link>)}</p>}
    <p>{t.tryThis}</p>
    <ul className="subs"><Links list={found.instead.slice(0, KINDS)} /><li><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></li></ul>
    <StillNot w={w} q={q} />
  </section><NewRow w={w} /></>
}
