import Link from "next/link"
import type { ReactNode } from "react"
import type { Below, Found, Group, Kept, ListFacts } from "@/commerce/list"
import { Icon, Pending } from "@/components"
import { Columns } from "@/components/catalogue/columns"
import { Description } from "@/components/catalogue/description"
import { FilterForm, ListFrame } from "@/components/catalogue/filter-form"
import { NewRow } from "@/components/catalogue/new-row"
import { Range } from "@/components/catalogue/range"
import { StillNot } from "@/components/catalogue/still-not"
import { Swatch } from "@/components/catalogue/swatch"
import { NotHere } from "@/components/wanted"
import { Wares } from "./card"
import { bloomText } from "./text"

type Where = ListFacts["w"]
/** A longer group gets a box to find a value in it. */
const MANY = 8
/** Brands of a category, and categories offered when a search finds nothing. */
const BRANDS = 24, KINDS = 8
/** A longer text of the staff's opens when somebody wants to read on. */
const LONG = 600

/** Categories, brands, collections, sellers, search and all products: the name with the way to it on one line, a white card with the filters, and beside it the products. */
export function BloomList({ facts }: { facts: ListFacts }) {
  const { w, name, note, intro, found, near, below, kind, query } = facts, { t } = w
  if (found.empty === "words") return <Unfound w={w} found={found} q={query.q!} />
  const { filters, used, pages, prev, next } = found
  return <>
    <h1>{name}</h1>
    {(note || intro) && <div className="saidfirst">{note && <p>{note}</p>}{intro && <p>{intro}</p>}</div>}
    {found.empty === "list" ? <Nothing icon="basket" say={t.empty}><Link className="button" href={`${w.path}/products`} prefetch={false}>{t.allProducts}</Link></Nothing>
      : <ListFrame className={filters ? "list petals with" : "list petals"}>
        <Tools w={w} found={found} />
        {below.length > 0 && <ul className={near.length > 0 ? "subs below" : "subs"}><Links list={below} /></ul>}
        {filters && <Filters w={w} filters={filters}>{near.length > 0 && <Tree facts={facts} inside={kind === "category" && below.length > 0} />}</Filters>}
        <div className="flow">
          {found.partly && <div className="partly"><p>{t.closest}</p><NotHere w={w} what={query.q} /></div>}
          {used.length > 0 && <ul className="used">
            {used.map(({ name, ...to }, i) => <li key={i}><Link {...to} prefetch={false} scroll={false}><Icon name="close" /><span className="unseen">{t.takeOff} </span>{name}</Link></li>)}
            <li><Link {...found.clear} prefetch={false} scroll={false}>{t.clearAll}</Link></li>
          </ul>}
          {found.empty && <Nothing icon="filter" say={t.noneFiltered}><Link className="button" {...found.clear} prefetch={false}>{t.clearAll}</Link></Nothing>}
          <h2 className="unseen">{t.products}</h2>
          <Wares first list={found.products} versions={found.versions} {...found.selling} />
          {pages.length > 0 && <nav className="pages" aria-label={t.pages}>
            {prev && <a {...prev}>{t.prev}</a>}
            {pages.map((p, i) => !p ? <span key={`gap${i}`} aria-hidden>…</span>
              : p.here ? <span key={p.n} aria-current="page"><span className="unseen">{t.page} </span>{p.n}</span>
              : <a key={p.n} rel={p.rel} href={p.href}><span className="unseen">{t.page} </span>{p.n}</a>)}
            {next && <a {...next}>{t.nextPage}</a>}
          </nav>}
        </div>
      </ListFrame>}
    <Told facts={facts} />
  </>
}
const Links = ({ list }: { list: Below[] }) => list.map((x) => <li key={x.id}><Link href={x.href} prefetch={false}>{x.name}<Pending /></Link></li>)
const Nothing = ({ icon, say, children }: { icon: "basket" | "filter"; say: string; children: ReactNode }) => <div className="nothing"><Icon name={icon} /><p>{say}</p><p>{children}</p></div>

/** How many there are and how they are shown: beside the name on a wide screen, and one line over the products on a phone. */
function Tools({ w: { t, shop }, found: { counted, filters, used, show, sort } }: { w: Where; found: Found }) {
  return <div className="tools">
    {filters && <button type="button" className="plain open" popoverTarget="filters"><Icon name="filter" />{t.filters}{used.length > 0 && ` (${used.length})`}</button>}
    <p role="status" className="soft">{counted}</p>
    {show.length > 0 && <p className="each"><span>{t.show}: </span>{show.map(({ n, here, ...to }) => here ? <span key={n} aria-current="true">{n}</span> : <Link key={n} {...to} prefetch={false} scroll={false}>{n}<Pending /></Link>)}</p>}
    <Columns shop={shop.id} offer={[2, 3, 4]} words={t.inRow} />
    <FilterForm action={sort.action} eager>
      <Hidden keep={sort.keep} />
      <select key={sort.now} name="sort" aria-label={t.sort} defaultValue={sort.now}>{sort.choices.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}</select>
      <noscript><button>{t.go}</button></noscript>
    </FilterForm>
  </div>
}

/** Where this list stands among the categories: the one above it, itself, and what is under it a step further in. */
function Tree({ facts: { w, up, name, near }, inside }: { facts: ListFacts; inside: boolean }) {
  const kinds = <ul>{near.map((k) => <li key={k.id}><Link href={k.href} prefetch={false} aria-current={k.here ? "page" : undefined}>{k.name}<small>{k.count}</small><Pending /></Link></li>)}</ul>
  return <nav className="near" aria-label={w.t.categories}><h2>{w.t.categories}</h2>
    {up && <Link className="higher" href={w.path + up.tail} prefetch={false}><Icon name="next" /><span><span className="unseen">{bloomText(w.lang).higher} </span>{up.name}</span></Link>}
    {inside ? <div className="branch"><strong aria-current="page">{name}</strong>{kinds}</div> : kinds}
  </nav>
}

const Hidden = ({ keep }: { keep: Kept }) => keep.map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)
/** Beside the products on a wide screen, a sheet over them on a smaller one. */
function Filters({ w: { t }, filters, children }: { w: Where; filters: NonNullable<Found["filters"]>; children: ReactNode }) {
  return <div id="filters" className="filters" popover="auto" role="region" aria-label={t.filters}>
    <div className="sheethead"><h2>{t.filters}</h2><button type="button" className="plain" popoverTarget="filters" popoverTargetAction="hide">{t.close}</button></div>
    {children}
    {/* The key draws the boxes afresh when the address changes, so they always show what is applied. */}
    <FilterForm key={filters.key} action={filters.action}>
      <Hidden keep={filters.keep} />
      {filters.groups.map((g) => <details key={g.key} className="part" open><summary>{g.name}<Icon name="next" /></summary><div role="group" aria-label={g.name}><Answers t={t} group={g} /></div></details>)}
      <div className="go"><button>{t.apply}</button></div>
    </FilterForm>
  </div>
}
function Answers({ t, group: g }: { t: Where["t"]; group: Group }): ReactNode {
  if (g.kind === "range") return <Range min={g.least} max={g.most} from={g.from} to={g.to} step={g.step} shown={g.shown} words={{ least: t.least, most: t.most, price: g.of === "price" ? t.price : g.name, apply: t.filter }} />
  if (g.kind === "switches") return g.lines.map((x) => <label className="tick" key={x.field}><input type="checkbox" name={x.field} value={x.value} defaultChecked={x.on} /><span>{x.name}</span>{x.count !== undefined && <small>{x.count}</small>}</label>)
  return <>{g.values.length > MANY && <input type="search" className="narrow" data-narrow="" aria-label={`${t.findIn} ${g.name}`} placeholder={`${t.findIn} ${g.name}`} />}
    <div className="many">{g.values.map((v) => <label className="tick" key={v.value}>
      <input type="checkbox" name={g.field} value={v.value} defaultChecked={v.on} />{g.colours && <Swatch value={v.value} />}<span>{v.name}</span><small>{v.count}</small>
    </label>)}</div></>
}

/** After the products: what staff wrote, which opens when it is long, then what is true of the list today and its brands. */
function Told({ facts: { w, description, about } }: { facts: ListFacts }) {
  const makers = about?.brands.links.slice(0, BRANDS) ?? [], words = bloomText(w.lang)
  if (!description && !about?.words && !about?.prices && !makers.length) return null
  return <section className="told-after" aria-label={words.aboutList}>
    {description && (description.length > LONG
      ? <div className="more"><div className="written"><Description source={description} /></div><label><input type="checkbox" className="unseen" />{words.readMore}<Icon name="next" /></label></div>
      : <Description source={description} />)}
    {about?.words && <p className="soft">{about.words}</p>}
    {(makers.length > 0 || about?.prices) && <ul className="subs" aria-label={about!.brands.name}><Links list={makers} />
      {about?.prices && <li><Link href={about.prices.href} prefetch={false}>{about.prices.name}<Pending /></Link></li>}</ul>}
  </section>
}

/** A search that found nothing: what may have been meant, where to look instead, and how to ask. */
function Unfound({ w, found, q }: { w: Where; found: Found; q: string }) {
  const { t, path } = w
  return <><h1>{t.search}</h1>
    <section className="nothing unfound">
      <Icon name="search" /><h2>{t.noneFor} “{q}”</h2>
      {found.meant.length > 0 && <p className="row meant"><span>{t.didYouMean}</span>{found.meant.map(({ q, ...to }) => <Link key={q} className="button" {...to} prefetch={false}>{q}</Link>)}</p>}
      <p>{t.tryThis}</p>
      <ul className="subs">{found.instead.length > 0 && <Links list={found.instead.slice(0, KINDS)} />}<li><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></li></ul>
      <StillNot w={w} q={q} />
    </section>
    <NewRow w={w} /></>
}
