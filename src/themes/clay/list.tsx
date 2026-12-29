import Link from "next/link"
import type { ReactNode } from "react"
import { type Below, type Found, type Group, kindsBelow, type Kept, type ListFacts } from "@/commerce/list"
import { Icon, Pending } from "@/components"
import { Columns } from "@/components/catalogue/columns"
import { Description } from "@/components/catalogue/description"
import { FilterForm, ListFrame } from "@/components/catalogue/filter-form"
import { NewRow } from "@/components/catalogue/new-row"
import { Products } from "@/components/catalogue/product-card"
import { PER_PAGE } from "@/components/catalogue/query"
import { Range } from "@/components/catalogue/range"
import { StillNot } from "@/components/catalogue/still-not"
import { Swatch } from "@/components/catalogue/swatch"
import { menuCategories, trail, tree } from "@/components/catalogue/tree"
import { NotHere } from "@/components/wanted"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { clayText } from "./text"

type Where = ListFacts["w"]
type T = Where["t"]
/** A longer group gets a box to find a value in it. So many brands of a category stand under its products. */
const MANY = 10, BRANDS = 24

/**
 * Categories, brands, collections, sellers, search and all products: the name on the warm band, a ruled
 * row of categories from edge to edge, one line with the filters and the order, and the products on
 * their tiles with nothing beside them.
 */
export async function ClayList({ facts }: { facts: ListFacts }) {
  const { w, name, note, intro, found } = facts, { t } = w
  return <>
    <header className="shelfhead"><h1>{name}</h1>
      {found.count > 0 && <p className="howmany" aria-hidden>{found.counted}</p>}
      {(note || intro) && <div>{note && <p>{note}</p>}{intro && <p>{intro}</p>}</div>}
    </header>
    <Row facts={facts} />
    {found.empty === "words" ? <><Unfound w={w} found={found} q={facts.query.q!} /><NewRow w={w} /></>
      : found.empty === "list" ? <div className="nothing"><p>{t.empty}</p><p><Link className="button" href={`${w.path}/products`} prefetch={false}>{t.allProducts}</Link></p></div>
      : <Shelf facts={facts} />}
    <Said facts={facts} />
  </>
}

const Links = ({ list }: { list: Below[] }) => list.map((x) => <li key={x.id}><Link href={x.href} prefetch={false}>{x.name}<Pending /></Link></li>)
/** What is under a category, or else what is beside it. A search and all products have the main categories. Other lists have narrower ones, as words. */
async function Row({ facts: { w, kind, category, below, belowSeen, near } }: { facts: ListFacts }) {
  if (kind !== "category" && kind !== "all" && kind !== "search") return below.length > 0 && <ul className="subs"><Links list={below} /></ul>
  const beside = async () => { const top = tree(await menuCategories(w.shop)); return kindsBelow(w, category ? trail(top, category.handle).at(-2)?.children ?? top : top).seen() }
  const kinds = below.length ? await belowSeen() : await beside(), here = near.find((k) => k.here)?.id
  return kinds.length > (category && !below.length ? 1 : 0) && <nav className="kindrow" aria-label={w.t.categories}><ul className="subs seen">{kinds.map((c) => <li key={c.id}>
    <Link href={c.href} prefetch={false} aria-current={c.id === here ? "page" : undefined}><Picture picture={pictureFor(w.shop, w.lang, "category", c.handle, c.example)} alt="" sizes="4rem" /><strong>{c.name}</strong><Pending /></Link>
  </li>)}</ul></nav>
}

function Shelf({ facts: { w, found, query } }: { facts: ListFacts }) {
  const { t, shop } = w, { filters, used, clear, show, sort, pages, prev, next, page, count } = found
  // From the address and not from the products: one that left the shop a moment ago makes a page shorter.
  const each = query.show ?? PER_PAGE, to = Math.min(page * each, count)
  return <>
    {found.partly && <div className="partly"><p>{t.closest}</p><NotHere w={w} what={query.q} /></div>}
    <ListFrame className="list above shelf">
      {filters && <Filters t={t} filters={filters} />}
      <div className="tools">
        <p role="status">{found.counted}</p>
        {filters && <button type="button" className="quiet open" popoverTarget="filters"><Icon name="filter" />{t.filters}{used.length > 0 && <b>{used.length}</b>}</button>}
        {show.length > 0 && <p className="each"><span>{t.show}: </span>{show.map(({ n, here, ...to }) => here ? <span key={n} aria-current="true">{n}</span> : <Link key={n} {...to} prefetch={false} scroll={false}>{n}<Pending /></Link>)}</p>}
        <Columns shop={shop.id} offer={[3, 4]} words={t.inRow} />
        <FilterForm action={sort.action} eager>
          <Hidden keep={sort.keep} />
          <select key={sort.now} name="sort" aria-label={t.sort} defaultValue={sort.now}>{sort.choices.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}</select>
          <noscript><button>{t.apply}</button></noscript>
        </FilterForm>
      </div>
      <section aria-label={t.products}>
        {used.length > 0 && <ul className="used">
          {used.map(({ name, ...to }, i) => <li key={i}><Link {...to} prefetch={false} scroll={false}><Icon name="close" /><span className="unseen">{t.takeOff} </span>{name}</Link></li>)}
          <li><Link {...clear} prefetch={false} scroll={false}>{t.clearAll}</Link></li>
        </ul>}
        {found.empty && <div className="nothing"><p>{t.noneFiltered}</p><p><Link className="button" {...clear} prefetch={false}>{t.clearAll}</Link></p></div>}
        <h2 className="unseen">{t.products}</h2>
        <Products list={found.products} versions={found.versions} {...found.selling} first />
        {pages.length > 0 && <footer className="onto">
          <p>{clayText(w.lang).shown((page - 1) * each + 1, to, count)}</p>
          <nav className="pages" aria-label={t.pages}>
            {prev && <a {...prev}>{t.prev}</a>}
            {pages.map((p, i) => !p ? <span key={`gap${i}`} aria-hidden>…</span>
              : p.here ? <span key={p.n} aria-current="page"><span className="unseen">{t.page} </span>{p.n}</span>
              : <a key={p.n} rel={p.rel} href={p.href}><span className="unseen">{t.page} </span>{p.n}</a>)}
            {next && <a {...next}>{t.nextPage}</a>}
          </nav>
        </footer>}
      </section>
    </ListFrame>
  </>
}

const Hidden = ({ keep }: { keep: Kept }) => keep.map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)
/** How many of a group are in use. A price counts as one. */
const inUse = (g: Group) => g.kind === "choices" ? g.values.filter((v) => v.on).length : g.kind === "switches" ? g.lines.filter((x) => x.on).length : Number(g.on)
/** One line of names on a wide screen, each opening over the products. On a phone a sheet. A number says how many are in use in each group. */
function Filters({ t, filters }: { t: T; filters: NonNullable<Found["filters"]> }) {
  return <div id="filters" className="filters" popover="auto" role="region" aria-label={t.filters}>
    <div className="sheethead"><h2>{t.filters}</h2><button type="button" className="plain" popoverTarget="filters" popoverTargetAction="hide" aria-label={t.close}><Icon name="close" /></button></div>
    {/* The key draws the boxes afresh when the address changes, so they always show what is applied. */}
    <FilterForm key={filters.key} action={filters.action}>
      <Hidden keep={filters.keep} />
      {filters.groups.map((g) => <details key={g.key} className="part"><summary><span>{g.name}{g.on && <b>{inUse(g)}</b>}</span><Icon name="next" /></summary><fieldset><legend className="unseen">{g.name}</legend><Answers t={t} group={g} /></fieldset></details>)}
      <div className="go"><button>{t.apply}</button></div>
    </FilterForm>
  </div>
}
const Tick = ({ field, value, name, on, count, dot }: { field: string; value: string; name: string; on: boolean; count?: number; dot?: boolean }) => <label className="tick">
  <input type="checkbox" name={field} value={value} defaultChecked={on} />{dot && <Swatch value={value} />}<span>{name}</span>{count !== undefined && <small>{count}</small>}</label>
function Answers({ t, group: g }: { t: T; group: Group }): ReactNode {
  if (g.kind === "range") return <Range min={g.least} max={g.most} from={g.from} to={g.to} step={g.step} shown={g.shown} words={{ least: t.least, most: t.most, price: g.of === "price" ? t.price : g.name, apply: t.filter }} />
  if (g.kind === "switches") return g.lines.map((x) => <Tick key={x.field} {...x} />)
  return <>{g.values.length > MANY && <input type="search" className="narrow" data-narrow="" aria-label={`${t.findIn} ${g.name}`} placeholder={`${t.findIn} ${g.name}`} />}
    <div className="many">{g.values.map((v) => <Tick key={v.value} field={g.field} {...v} dot={g.colours} />)}</div></>
}

/** Under the products, as the words on the home page stand: the title on one side, and on the other what staff wrote and what is true of the list today. */
function Said({ facts: { w, description, about } }: { facts: ListFacts }) {
  const makers = about?.brands.links.slice(0, BRANDS) ?? []
  if (!description && !about?.words && !about?.prices && !makers.length) return null
  return <section className="listsaid" aria-labelledby="listsaid"><h2 id="listsaid">{clayText(w.lang).goodToKnow}</h2>
    <div>{description && <Description source={description} />}
      {about?.words && <p>{about.words}</p>}
      {makers.length > 0 && <nav aria-label={about!.brands.name}><h3>{about!.brands.name}</h3><ul><Links list={makers} /></ul></nav>}
      {about?.prices && <p><Link className="button" href={about.prices.href} prefetch={false}>{about.prices.name}<Pending /></Link></p>}
    </div></section>
}

/** A search that found nothing: what may have been meant, everything there is, and how to ask. The main categories stand above. */
function Unfound({ w, found, q }: { w: Where; found: Found; q: string }) {
  const { t, path } = w
  return <section className="unfound"><h2>{t.noneFor} “{q}”</h2>
    {found.meant.length > 0 && <p className="row meant"><span>{t.didYouMean}</span>{found.meant.map(({ q, ...to }) => <Link key={q} {...to} prefetch={false}>{q}</Link>)}</p>}
    <p>{t.tryThis}</p>
    <p><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></p>
    <StillNot w={w} q={q} /></section>
}
