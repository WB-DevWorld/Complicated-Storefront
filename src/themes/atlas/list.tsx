import Link from "next/link"
import type { ReactNode } from "react"
import type { Below, Found, Group, Kept, ListFacts } from "@/commerce/list"
import { Icon, Pending } from "@/components"
import { Description } from "@/components/catalogue/description"
import { FilterForm, ListFrame } from "@/components/catalogue/filter-form"
import { NewRow } from "@/components/catalogue/new-row"
import { Products } from "@/components/catalogue/product-card"
import { PER_PAGE, type Query, writeQuery } from "@/components/catalogue/query"
import { Range } from "@/components/catalogue/range"
import { StillNot } from "@/components/catalogue/still-not"
import { Swatch } from "@/components/catalogue/swatch"
import { NotHere } from "@/components/wanted"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { Views } from "./live"
import { Mark, markFor, type MarkName } from "./marks"
import type { AtlasSettings } from "./settings"
import { Wholesale } from "./sides"
import { atlasText } from "./text"

type Where = ListFacts["w"]
/** A longer group gets a box to find a value in it. */
const MANY = 10
/** How many are offered: brands as a quick choice, brands of a category, and departments when a search finds nothing. */
const QUICK = 4, BRANDS = 24, KINDS = 8

/** Categories, brands, collections, sellers, search and all products: the name on the shop's colour, what is under it, and the filters as a card beside the products. */
export async function AtlasList({ facts, settings }: { facts: ListFacts; settings: AtlasSettings }) {
  const { w, kind, found, below } = facts, { t } = w
  return <div className="atlas-list">
    <Top facts={facts} />
    {kind === "category" ? below.length > 0 && <Under w={w} kinds={await facts.belowSeen()} />
      : below.length > 0 && <ul className="subs"><Links list={below} /></ul>}
    {found.empty === "words" ? <Unfound w={w} found={found} q={facts.query.q!} />
      : found.empty === "list" ? <div className="nothing"><Mark name="box" /><p>{t.empty}</p><p><Link className="button" href={`${w.path}/products`} prefetch={false}>{t.allProducts}</Link></p></div>
      : <Shelf facts={facts} settings={settings} />}
    <After facts={facts} />
  </div>
}
const Links = ({ list }: { list: Below[] }) => list.map((x) => <li key={x.id}><Link href={x.href} prefetch={false}>{x.name}<Pending /></Link></li>)

/** The name, the way back up, and for a category its picture or one of its products. */
async function Top({ facts: { w, name, note, intro, up, category, kind } }: { facts: ListFacts }) {
  const picture = category && pictureFor(w.shop, w.lang, "category", category.handle, await category.example())
  return <header className="kindtop" data-kind={kind}>
    <div>{up && <Link href={w.path + up.tail} prefetch={false}><Icon name="next" /><span className="unseen">{atlasText(w.lang).higher} </span>{up.name}</Link>}
      <h1>{name}</h1>{note && <p>{note}</p>}{intro && <p>{intro}</p>}</div>
    {picture && <Picture picture={picture} alt="" sizes="10rem" priority={false} />}
  </header>
}
/** What is under a category: each with a product and how many there are. */
function Under({ w, kinds }: { w: Where; kinds: Awaited<ReturnType<ListFacts["belowSeen"]>> }) {
  const words = atlasText(w.lang)
  return <nav className="subkinds" aria-label={w.t.categories}><ul>{kinds.map((c) => <li key={c.id}><Link href={c.href} prefetch={false}>
    <Picture picture={pictureFor(w.shop, w.lang, "category", c.handle, c.example)} alt="" sizes="4rem" /><span><strong>{c.name}</strong>{c.count !== undefined && <small>{words.products(c.count)}</small>}</span><Pending />
  </Link></li>)}</ul></nav>
}

/** A search that found nothing: what may have been meant, where to look instead, and how to ask. */
function Unfound({ w, found, q }: { w: Where; found: Found; q: string }) {
  const { t, path } = w
  return <><section className="atlas-card unfound">
    <h2>{t.noneFor} “{q}”</h2>
    {found.meant.length > 0 && <p className="row meant"><span>{t.didYouMean}</span>{found.meant.map(({ q, ...to }) => <Link key={q} className="button" {...to} prefetch={false}>{q}</Link>)}</p>}
    <p>{t.tryThis}</p>
    <ul className="subs">{found.instead.slice(0, KINDS).map((c) => <li key={c.id}><Link href={c.href} prefetch={false}>{c.name}<Pending /></Link></li>)}
      <li><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></li></ul>
    <StillNot w={w} q={q} />
  </section><NewRow w={w} /></>
}

function Shelf({ facts: { w, found, near, below, query }, settings }: { facts: ListFacts; settings: AtlasSettings }) {
  const { t, shop } = w, { filters, used, pages, prev, next, show, products, count, page } = found, words = atlasText(w.lang), first = settings.rows ? "rows" : "grid"
  // From the address and not from the products: one that left the shop a moment ago makes a page shorter.
  const each = query.show ?? PER_PAGE, from = (page - 1) * each + 1, to = Math.min(page * each, count)
  return <>
    {found.partly && <div className="partly"><p>{t.closest}</p><NotHere w={w} what={query.q} /></div>}
    <ListFrame className={filters ? "list shelf with" : "list shelf"}>
      {filters && <Filters w={w} filters={filters} /* What is under the category stands above already. */ near={below.length ? [] : near} />}
      <section className="goods" data-view={first} aria-label={t.products}>
        <div className="tools">
          <p role="status">{found.counted}</p>
          {filters && <button type="button" className="quiet open" popoverTarget="filters"><Icon name="filter" />{t.filters}{used.length > 0 && ` (${used.length})`}</button>}
          {show.length > 0 && <p className="each"><span>{t.show}: </span>{show.map(({ n, here, ...to }) => here ? <span key={n} aria-current="true">{n}</span> : <Link key={n} {...to} prefetch={false} scroll={false}>{n}<Pending /></Link>)}</p>}
          <Views shop={shop.id} first={first} label={words.view} names={{ grid: words.grid, rows: words.rows }} />
          <Order w={w} sort={found.sort} />
        </div>
        {filters && <Choices w={w} found={found} query={query} quick={settings.quick} />}
        {found.empty && <div className="nothing"><Icon name="filter" /><p>{t.noneFiltered}</p><p><Link className="button" {...found.clear} prefetch={false}>{t.clearAll}</Link></p></div>}
        <h2 className="unseen">{t.products}</h2>
        <Products list={products} versions={found.versions} {...found.selling} first />
        {pages.length > 0 && <div className="onward">
          <p>{words.shown(from, to, count)}<progress value={to} max={count} aria-hidden /></p>
          <nav className="pages" aria-label={t.pages}>
            {prev && <a {...prev}>{t.prev}</a>}
            {pages.map((p, i) => !p ? <span key={`gap${i}`} aria-hidden>…</span>
              : p.here ? <span key={p.n} aria-current="page"><span className="unseen">{t.page} </span>{p.n}</span>
              : <a key={p.n} rel={p.rel} href={p.href}><span className="unseen">{t.page} </span>{p.n}</a>)}
            {next && <a {...next}>{t.nextPage}</a>}
          </nav>
        </div>}
      </section>
    </ListFrame>
  </>
}

/** The filters in use, each to be taken off, and then the few most people want, one tap away also on a phone. */
function Choices({ w: { t, lang }, found: { filters, used, clear, empty }, query, quick }: { w: Where; found: Found; query: Query; quick: boolean }) {
  const add = (more: Partial<Query>) => ({ href: filters!.action + writeQuery({ ...query, page: 1, ...more }), rel: "nofollow" })
  const offers = !quick || empty ? [] : filters!.groups.flatMap((g): { name: string; href: string; rel: string }[] =>
    g.kind === "switches" ? g.lines.filter((x) => !x.on).map((x) => ({ name: x.name, ...add(x.field === "sale" ? { sale: true } : { inStock: true }) }))
    : g.kind === "choices" && g.key === "brand" && !g.on ? g.values.slice(0, QUICK).map((v) => ({ name: v.name, ...add({ brands: [v.value] }) })) : [])
  if (!used.length && !offers.length) return null
  return <div className="chips">
    {used.length > 0 && <ul className="used">
      {used.map(({ name, ...to }, i) => <li key={i}><Link {...to} prefetch={false} scroll={false}><span className="unseen">{t.takeOff} </span>{name}<Icon name="close" /></Link></li>)}
      <li><Link {...clear} prefetch={false} scroll={false}>{t.clearAll}</Link></li>
    </ul>}
    {offers.length > 0 && <ul className="quickly" aria-label={atlasText(lang).quick}>{offers.map(({ name, ...to }) => <li key={to.href}><Link {...to} prefetch={false} scroll={false}>{name}<Pending /></Link></li>)}</ul>}
  </div>
}

const Hidden = ({ keep }: { keep: Kept }) => keep.map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)
function Order({ w: { t }, sort }: { w: Where; sort: Found["sort"] }) {
  return <FilterForm action={sort.action} eager>
    <Hidden keep={sort.keep} />
    <select key={sort.now} name="sort" aria-label={t.sort} defaultValue={sort.now}>
      {sort.choices.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}
    </select>
    <noscript><button>{t.go}</button></noscript>
  </FilterForm>
}

/** Beside the products on a wide screen, and a sheet over them on a phone. Each group has its drawing, as the cards beside a product have. */
function Filters({ w: { t, lang }, filters, near }: { w: Where; filters: NonNullable<Found["filters"]>; near: ListFacts["near"] }) {
  return <div id="filters" className="filters" popover="auto" role="region" aria-label={t.filters}>
    <div className="sheethead"><h2>{t.filters}</h2><button type="button" className="plain" popoverTarget="filters" popoverTargetAction="hide"><Icon name="close" />{t.close}</button></div>
    {near.length > 0 && <nav className="near" aria-label={t.categories}><h2><span><Mark name="dots" />{atlasText(lang).departments}</span></h2>
      <ul>{near.map((k) => <li key={k.id}><Link href={k.href} prefetch={false} aria-current={k.here ? "page" : undefined}>{k.name}<small>{k.count}</small><Pending /></Link></li>)}</ul></nav>}
    {/* The key draws the boxes afresh when the address changes, so they always show what is applied. */}
    <FilterForm key={filters.key} action={filters.action}>
      <Hidden keep={filters.keep} />
      {filters.groups.map((g) => <details key={g.key} className="part" open><summary><span><Mark name={markOf(g)} />{g.name}</span><Icon name="next" /></summary><div role="group" aria-label={g.name}><Answers t={t} group={g} /></div></details>)}
      <div className="go"><button>{t.apply}</button></div>
    </FilterForm>
  </div>
}
const OURS: Record<string, MarkName> = { price: "tag", brand: "proof", availability: "box" }
const markOf = (g: Group) => OURS[g.key] ?? markFor(g.name)
function Answers({ t, group: g }: { t: Where["t"]; group: Group }): ReactNode {
  switch (g.kind) {
    case "range": return <Range min={g.least} max={g.most} from={g.from} to={g.to} step={g.step} shown={g.shown} words={{ least: t.least, most: t.most, price: g.of === "price" ? t.price : g.name, apply: t.filter }} />
    case "switches": return g.lines.map((x) => <label className="tick" key={x.field}><input type="checkbox" name={x.field} value={x.value} defaultChecked={x.on} /><span>{x.name}</span>{x.count !== undefined && <small>{x.count}</small>}</label>)
    case "choices": return <>{g.values.length > MANY && <input type="search" className="narrow" data-narrow="" aria-label={`${t.findIn} ${g.name}`} placeholder={`${t.findIn} ${g.name}`} />}
      <div className="many">{g.values.map((v) => <label className="tick" key={v.value}>
        <input type="checkbox" name={g.field} value={v.value} defaultChecked={v.on} />{g.colours && <Swatch value={v.value} />}<span>{v.name}</span><small>{v.count}</small>
      </label>)}</div></>
  }
}

/** After the products: what staff wrote and what is true of the list today, and the way to trade prices. */
function After({ facts: { w, description, about } }: { facts: ListFacts }) {
  const told = description || about?.words || about?.prices || about?.brands.links.length
  return <div className="after">
    {told && <section className="atlas-card"><h2>{atlasText(w.lang).aboutList}</h2>
      {description && <Description source={description} />}
      {about?.words && <p>{about.words}</p>}
      {about?.prices && <p><Link className="more" href={about.prices.href} prefetch={false}>{about.prices.name}<Mark name="arrow" /><Pending /></Link></p>}
      {about && about.brands.links.length > 0 && <nav aria-label={about.brands.name}><h3>{about.brands.name}</h3><ul className="subs"><Links list={about.brands.links.slice(0, BRANDS)} /></ul></nav>}
    </section>}
    <Wholesale w={w} />
  </div>
}
