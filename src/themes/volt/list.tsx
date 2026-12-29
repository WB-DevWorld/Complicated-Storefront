import Link from "next/link"
import type { ReactNode } from "react"
import type { Below, Found, Group, Kept, ListFacts } from "@/commerce/list"
import { Icon, Pending } from "@/components"
import { Columns } from "@/components/catalogue/columns"
import { Description } from "@/components/catalogue/description"
import { FilterForm, ListFrame } from "@/components/catalogue/filter-form"
import { NewRow } from "@/components/catalogue/new-row"
import { Products } from "@/components/catalogue/product-card"
import { type Query, writeQuery } from "@/components/catalogue/query"
import { Range } from "@/components/catalogue/range"
import { StillNot } from "@/components/catalogue/still-not"
import { Swatch } from "@/components/catalogue/swatch"
import { NotHere } from "@/components/wanted"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import type { VoltSettings } from "./settings"
import { voltText } from "./text"

type Where = ListFacts["w"]
/** A longer group gets a box to find a value in it. */
const MANY = 10
/** How many stand in the line of quick choices, and how long one may be. */
const PICKS = 8, SHORT = 24
/** Brands of a category, and categories offered when a search finds nothing. */
const BRANDS = 24, KINDS = 8

/** Categories, brands, collections, sellers, search and all products: the filters on a grey panel as high as the page, and beside it one line with the name, how many there are and how they are shown. */
export async function VoltList({ facts, settings }: { facts: ListFacts; settings: VoltSettings }) {
  const { w, found } = facts, { t } = w
  if (found.empty === "words") return <><Unfound w={w} found={found} q={facts.query.q!} /><NewRow w={w} /></>
  if (found.empty === "list") return <><Name facts={facts} />
    <div className="nothing"><Icon name="basket" /><p>{t.empty}</p><p><Link className="button" href={`${w.path}/products`} prefetch={false}>{t.allProducts}</Link></p></div>
    <AboutHere facts={facts} /></>
  const { filters, products, pages, prev, next } = found
  return <ListFrame className={filters ? "list voltlist with" : "list voltlist"}>
    <Name facts={facts} />
    {filters && <Panel w={w} filters={filters} /* What is under a category stands above its products, with pictures. */ near={facts.below.length ? [] : facts.near} />}
    <div className="goods">
      <Ways facts={facts} />
      {filters && !found.empty && settings.pick && <Picks all={voltText(w.lang).every} groups={filters.groups} action={filters.action} query={facts.query} />}
      {found.partly && <div className="partly"><p>{t.closest}</p><NotHere w={w} what={facts.query.q} /></div>}
      <Used found={found} t={t} />
      {found.empty && <div className="nothing"><Icon name="filter" /><p>{t.noneFiltered}</p><p><Link className="button" {...found.clear} prefetch={false}>{t.clearAll}</Link></p></div>}
      <h2 className="unseen">{t.products}</h2>
      <Products list={products} versions={found.versions} {...found.selling} first />
      {pages.length > 0 && <nav className="pages" aria-label={t.pages}>
        {prev && <a {...prev} className="step"><Icon name="next" />{t.prev}</a>}
        <ol>{pages.map((p, i) => <li key={p ? p.n : `gap${i}`}>{!p ? <span aria-hidden>…</span>
          : p.here ? <span aria-current="page"><span className="unseen">{t.page} </span>{p.n}</span>
          : <a rel={p.rel} href={p.href}><span className="unseen">{t.page} </span>{p.n}</a>}</li>)}</ol>
        {next && <a {...next} className="step">{t.nextPage}<Icon name="next" /></a>}
      </nav>}
      <AboutHere facts={facts} />
    </div>
  </ListFrame>
}

/** The page's name with how many it holds, and at its end how they are shown. On a phone the filters and the order get a line of their own. */
function Name({ facts: { w, name, up, note, intro, found } }: { facts: ListFacts }) {
  const { t, shop } = w, { filters, used, show, sort } = found
  return <header className="tools">
    <div className="named">
      {up && <Link className="up" href={w.path + up.tail} prefetch={false}><Icon name="next" /><span className="unseen">{voltText(w.lang).higher} </span>{up.name}</Link>}
      <h1>{name}</h1><p className="howmany" role="status">{found.counted}</p>
      {note && <p className="note">{note}</p>}{intro && <p className="note">{intro}</p>}
    </div>
    {(found.count > 0 || used.length > 0) && <div className="ways">
      {filters && <button type="button" className="quiet open" popoverTarget="filters"><Icon name="filter" />{t.filters}{used.length > 0 && <b>{used.length}</b>}</button>}
      {show.length > 0 && <p className="each"><span>{t.show}: </span>{show.map(({ n, here, ...to }) => here ? <span key={n} aria-current="true">{n}</span> : <Link key={n} {...to} prefetch={false} scroll={false}>{n}<Pending /></Link>)}</p>}
      <Columns shop={shop.id} offer={[3, 4]} words={t.inRow} />
      <FilterForm action={sort.action} eager>
        <Hidden keep={sort.keep} />
        <select key={sort.now} name="sort" aria-label={t.sort} defaultValue={sort.now}>{sort.choices.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}</select>
        <noscript><button>{t.go}</button></noscript>
      </FilterForm>
    </div>}
  </header>
}

/** What is under a category, each with a picture and how many there are. For other pages the narrower lists are words. */
async function Ways({ facts: { w, kind, below, belowSeen } }: { facts: ListFacts }) {
  if (!below.length) return null
  if (kind !== "category") return <ul className="subs"><Links list={below} /></ul>
  return <nav className="sorts" aria-label={w.t.categories}><ul>{(await belowSeen()).map((c) => <li key={c.id}><Link href={c.href} prefetch={false}>
    <Picture picture={pictureFor(w.shop, w.lang, "category", c.handle, c.example)} alt="" sizes="6rem" /><strong>{c.name}</strong>{c.count !== undefined && <small>{voltText(w.lang).products(c.count)}</small>}<Pending />
  </Link></li>)}</ul></nav>
}
const Links = ({ list }: { list: Below[] }) => list.map((x) => <li key={x.id}><Link href={x.href} prefetch={false}>{x.name}<Pending /></Link></li>)

/**
 * The specification that tells these products apart best, such as the voltage, as one line to choose from.
 * Where products are of many kinds it is the brand. A tap shows only those, and "All" brings the rest back.
 */
function Picks({ all, groups, action, query }: { all: string; groups: Group[]; action: string; query: Query }) {
  const fits = groups.flatMap((g) => g.kind === "choices" && !g.colours && g.values.length > 1 && g.values.every((v) => v.name.length <= SHORT) ? [g] : [])
  const g = fits.find((x) => x.key !== "brand") ?? fits[0]
  if (!g) return null
  const spec = g.key === "brand" ? null : g.key.slice(2)
  const to = (value?: string) => {
    const { [spec ?? ""]: _, ...rest } = query.specs, some = value === undefined ? [] : [value]
    return { href: action + writeQuery({ ...query, page: 1, ...(spec === null ? { brands: some } : { specs: value === undefined ? rest : { ...rest, [spec]: some } }) }), rel: "nofollow", prefetch: false, scroll: false }
  }
  // One in use keeps its place in the line, also when others have more products.
  const shown = [...g.values.filter((v) => v.on), ...g.values.filter((v) => !v.on)].slice(0, PICKS), values = g.values.filter((v) => shown.includes(v))
  return <nav className="picks" aria-label={g.name}><b aria-hidden>{g.name}</b><ul>
    <li><Link {...to()} aria-current={g.on ? undefined : "true"}>{all}<Pending /></Link></li>
    {values.map((v) => <li key={v.value}><Link {...to(v.value)} aria-current={v.on ? "true" : undefined}>{v.name}<Pending /></Link></li>)}
  </ul></nav>
}

/** The filters in use, each to be taken off. */
function Used({ found: { used, clear }, t }: { found: Found; t: Where["t"] }) {
  return used.length > 0 && <ul className="used">
    {used.map(({ name, ...to }, i) => <li key={i}><Link {...to} prefetch={false} scroll={false}><span className="unseen">{t.takeOff} </span>{name}<Icon name="close" /></Link></li>)}
    <li><Link {...clear} prefetch={false} scroll={false}>{t.clearAll}</Link></li>
  </ul>
}

const Hidden = ({ keep }: { keep: Kept }) => keep.map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)
/** Beside the products on a wide screen, a sheet over them on a smaller one. */
function Panel({ w: { t }, filters, near }: { w: Where; filters: NonNullable<Found["filters"]>; near: ListFacts["near"] }) {
  return <aside id="filters" className="filters" popover="auto" aria-label={t.filters}>
    <div className="sheethead"><h2>{t.filters}</h2><button type="button" className="plain" popoverTarget="filters" popoverTargetAction="hide">{t.close}</button></div>
    {near.length > 0 && <nav className="near" aria-label={t.categories}><h2>{t.categories}</h2><ul>{near.map((k) => <li key={k.id}><Link href={k.href} prefetch={false} aria-current={k.here ? "page" : undefined}>{k.name}<small>{k.count}</small><Pending /></Link></li>)}</ul></nav>}
    {/* The key draws the boxes afresh when the address changes, so they always show what is applied. */}
    <FilterForm key={filters.key} action={filters.action}>
      <Hidden keep={filters.keep} />
      {filters.groups.map((g) => <details key={g.key} className="part" open><summary>{g.name}<Icon name="next" /></summary><fieldset><legend className="unseen">{g.name}</legend><Answers t={t} group={g} /></fieldset></details>)}
      <p className="go"><button>{t.apply}</button></p>
    </FilterForm>
  </aside>
}
function Answers({ t, group: g }: { t: Where["t"]; group: Group }): ReactNode {
  if (g.kind === "range") return <Range min={g.least} max={g.most} from={g.from} to={g.to} step={g.step} shown={g.shown} words={{ least: t.least, most: t.most, price: g.of === "price" ? t.price : g.name, apply: t.filter }} />
  if (g.kind === "switches") return g.lines.map((x) => <label className="tick" key={x.field}><input type="checkbox" name={x.field} value={x.value} defaultChecked={x.on} /><span>{x.name}</span>{x.count !== undefined && <small>{x.count}</small>}</label>)
  return <>{g.values.length > MANY && <input type="search" className="narrow" data-narrow="" aria-label={`${t.findIn} ${g.name}`} placeholder={`${t.findIn} ${g.name}`} />}
    <div className="many">{g.values.map((v) => <label className="tick" key={v.value}>
      <input type="checkbox" name={g.field} value={v.value} defaultChecked={v.on} />{g.colours && <Swatch value={v.value} />}<span>{v.name}</span><small>{v.count}</small>
    </label>)}</div></>
}

/** After the products: what staff wrote and what is true of the list today, with the category's brands beside it. */
function AboutHere({ facts: { w, description, about } }: { facts: ListFacts }) {
  const makers = about?.brands.links.slice(0, BRANDS) ?? []
  if (!description && !about?.words && !about?.prices && !makers.length) return null
  return <section className="abouthere" aria-labelledby="abouthere">
    <div><h2 id="abouthere">{voltText(w.lang).aboutList}</h2>
      {description && <Description source={description} />}
      {about?.words && <p>{about.words}</p>}
      {about?.prices && <p><Link className="button" href={about.prices.href} prefetch={false}>{about.prices.name}<Pending /></Link></p>}
    </div>
    {makers.length > 0 && <nav aria-label={about!.brands.name}><h3>{about!.brands.name}</h3><ul className="subs"><Links list={makers} /></ul></nav>}
  </section>
}

/** A search that found nothing: what may have been meant, where to look instead, and how to ask. */
function Unfound({ w, found, q }: { w: Where; found: Found; q: string }) {
  const { t, path } = w
  return <section className="unfound">
    <Icon name="search" /><h1>{t.noneFor} “{q}”</h1>
    {found.meant.length > 0 && <p className="row meant"><span>{t.didYouMean}</span>{found.meant.map(({ q, ...to }) => <Link key={q} className="button" {...to} prefetch={false}>{q}</Link>)}</p>}
    <p>{t.tryThis}</p>
    <ul className="subs">{found.instead.length > 0 && <Links list={found.instead.slice(0, KINDS)} />}<li><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></li></ul>
    <StillNot w={w} q={q} />
  </section>
}
