import Link from "next/link"
import type { Below, Found, Group, Kept, ListFacts } from "@/commerce/list"
import { Icon, Pending } from "@/components"
import { Columns } from "@/components/catalogue/columns"
import { Description } from "@/components/catalogue/description"
import { FilterForm, ListFrame } from "@/components/catalogue/filter-form"
import { NewRow } from "@/components/catalogue/new-row"
import { Products } from "@/components/catalogue/product-card"
import { writeQuery } from "@/components/catalogue/query"
import { Range } from "@/components/catalogue/range"
import { StillNot } from "@/components/catalogue/still-not"
import { Swatch } from "@/components/catalogue/swatch"
import { NotHere } from "@/components/wanted"
import { onePerson } from "./maker"
import type { FolioSettings } from "./settings"
import { folioText } from "./text"

type Where = ListFacts["w"]
/** What filters call the specification that says who wrote a book. */
const AUTHOR = "s.author"
/** A longer group gets a box to find a value in it. */
const MANY = 10
/** An index of fewer names helps nobody, and one of more is a page of its own. */
const LEAST = 4, MOST = 60, KINDS = 8

/** Categories, brands, collections, sellers, search and all products, as the shelves of a bookshop: the name, the covers in ruled rows with the filters joined to them, and an index at the end. */
export function FolioList({ facts, settings }: { facts: ListFacts; settings: FolioSettings }) {
  const { w, name, note, intro, below, found, kind } = facts, { t } = w
  // Beside the covers the categories stand among the filters, so that this row is for phones, and for lists without filters.
  const beside = !found.empty && found.filters && facts.near.length > 0 && kind === "category"
  return <>
    <h1>{name}</h1>
    {(note || intro) && <div className="foreword">{note && <p>{note}</p>}{intro && <p>{intro}</p>}</div>}
    {below.length > 0 && <nav className={beside ? "branches beside" : "branches"} aria-label={kind === "category" ? t.categories : name}><ul><Names list={below} /></ul></nav>}
    {found.empty === "words" ? <Unfound w={w} found={found} q={facts.query.q!} />
      : found.empty === "list" ? <div className="nothing"><p>{t.empty}</p><p><Link className="button" href={`${w.path}/products`} prefetch={false}>{t.allProducts}</Link></p></div>
      : <Shelves facts={facts} settings={settings} />}
    <Colophon facts={facts} index={settings.index} />
  </>
}
const Names = ({ list }: { list: Pick<Below, "name" | "href">[] }) => list.map((x) => <li key={x.href}><Link href={x.href} prefetch={false}>{x.name}<Pending /></Link></li>)

/** A search that found nothing: the words on the cover of a book that isn't here, and beside it what may have been meant and where to look. */
function Unfound({ w, found, q }: { w: Where; found: Found; q: string }) {
  const { t, path } = w
  return <><section className="unfound">
    <div className="blank" aria-hidden><span>{q}</span></div>
    <div><h2>{t.noneFor} “{q}”</h2>
      {found.meant.length > 0 && <p className="meant">{t.didYouMean} {found.meant.map(({ q, ...to }) => <Link key={q} {...to} prefetch={false}>{q}</Link>)}</p>}
      <p>{t.tryThis}</p>
      <nav className="branches" aria-label={t.categories}><ul><Names list={found.instead.slice(0, KINDS)} /><li><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></li></ul></nav>
      <StillNot w={w} q={q} /></div>
  </section><NewRow w={w} /></>
}

function Shelves({ facts: { w, found, near, query }, settings }: { facts: ListFacts; settings: FolioSettings }) {
  const { t, shop } = w, { filters, used, clear, pages, prev, next, show, page, last } = found, words = folioText(w.lang)
  return <>
    {found.partly && <div className="foreword"><p>{t.closest}</p><NotHere w={w} what={query.q} /></div>}
    <ListFrame className={filters ? "list stacks with" : "list stacks"}>
      {filters && <Filters w={w} filters={filters} near={near} open={settings.filters} />}
      <section aria-label={t.products}>
        <header className="tools">
          <p role="status">{found.counted}{last > 1 && <span>{words.pageOf(page, last)}</span>}</p>
          {filters && <button type="button" className="quiet open" popoverTarget="filters"><Icon name="filter" />{t.filters}{used.length > 0 && <b>{used.length}</b>}</button>}
          {show.length > 0 && <p className="each"><span>{t.show}: </span>{show.map(({ n, here, ...to }) => here ? <span key={n} aria-current="true">{n}</span> : <Link key={n} {...to} prefetch={false} scroll={false}>{n}<Pending /></Link>)}</p>}
          <Columns shop={shop.id} offer={[3, 4]} words={t.inRow} />
          <Order w={w} sort={found.sort} />
        </header>
        {used.length > 0 && <ul className="used">
          {used.map(({ name, ...to }, i) => <li key={i}><Link {...to} prefetch={false} scroll={false}><span className="unseen">{t.takeOff} </span>{name}<Icon name="close" /></Link></li>)}
          <li><Link {...clear} prefetch={false} scroll={false}>{t.clearAll}</Link></li>
        </ul>}
        {found.empty && <div className="nothing"><p>{t.noneFiltered}</p><p><Link className="button" {...clear} prefetch={false}>{t.clearAll}</Link></p></div>}
        <h2 className="unseen">{t.products}</h2>
        <Products list={found.products} versions={found.versions} {...found.selling} first />
        {pages.length > 0 && <nav className="leaves" aria-label={t.pages}><ol>
          {prev && <li><a {...prev}><Icon name="next" /><span>{t.prev}</span></a></li>}
          {pages.map((p, i) => <li key={p ? p.n : `gap${i}`}>{!p ? <span aria-hidden>…</span>
            : p.here ? <strong aria-current="page"><span className="unseen">{t.page} </span>{p.n}</strong>
            : <a rel={p.rel} href={p.href}><span className="unseen">{t.page} </span>{p.n}</a>}</li>)}
          {next && <li><a {...next}><span>{t.nextPage}</span><Icon name="next" /></a></li>}
        </ol></nav>}
      </section>
    </ListFrame>
  </>
}

const Hidden = ({ keep }: { keep: Kept }) => keep.map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)
function Order({ w: { t }, sort }: { w: Where; sort: Found["sort"] }) {
  return <FilterForm action={sort.action} eager>
    <Hidden keep={sort.keep} />
    <label><span>{t.sort}</span><select key={sort.now} name="sort" defaultValue={sort.now}>{sort.choices.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}</select></label>
    <noscript><button>{t.go}</button></noscript>
  </FilterForm>
}

/** Books are chosen by who wrote them, and only then by what they cost. */
const order = (g: Group) => (g.key === AUTHOR ? 0 : g.key === "brand" ? 1 : g.kind === "choices" ? 2 : 3)
function Filters({ w: { t }, filters, near, open }: { w: Where; filters: NonNullable<Found["filters"]>; near: ListFacts["near"]; open: boolean }) {
  return <div id="filters" className="filters" popover="auto" role="region" aria-label={t.filters}>
    <div className="sheethead"><h2>{t.filters}</h2><button type="button" className="plain" popoverTarget="filters" popoverTargetAction="hide"><Icon name="close" /><span className="unseen">{t.close}</span></button></div>
    {near.length > 0 && <nav className="near" aria-label={t.categories}><h2>{t.categories}</h2><ul>{near.map((k) => <li key={k.id}><Link href={k.href} prefetch={false} aria-current={k.here ? "page" : undefined}>{k.name}<data value={k.count}>{k.count}</data><Pending /></Link></li>)}</ul></nav>}
    {/* The key draws the boxes afresh when the address changes, so they always show what is applied. */}
    <FilterForm key={filters.key} action={filters.action}>
      <Hidden keep={filters.keep} />
      {[...filters.groups].sort((a, b) => order(a) - order(b)).map((g) => <details key={g.key} className="part" open={open || g.on}><summary><h2>{g.name}</h2><Icon name="next" /></summary><Answers t={t} group={g} /></details>)}
      <div className="go"><button>{t.apply}</button></div>
    </FilterForm>
  </div>
}
function Answers({ t, group: g }: { t: Where["t"]; group: Group }) {
  if (g.kind === "range") return <div role="group" aria-label={g.name}><Range min={g.least} max={g.most} from={g.from} to={g.to} step={g.step} shown={g.shown} words={{ least: t.least, most: t.most, price: g.of === "price" ? t.price : g.name, apply: t.filter }} /></div>
  const lines = g.kind === "switches" ? g.lines : g.values.map((v) => ({ ...v, field: g.field })), find = `${t.findIn} ${g.name}`
  return <div role="group" aria-label={g.name}>
    {lines.length > MANY && <input type="search" className="narrow" data-narrow="" aria-label={find} placeholder={find} />}
    <ul className="many">{lines.map((x) => <li key={x.field + x.value}><label className="tick"><input type="checkbox" name={x.field} value={x.value} defaultChecked={x.on} />{g.kind === "choices" && g.colours && <Swatch value={x.value} />}<span>{x.name}</span>{x.count !== undefined && <data value={x.count}>{x.count}</data>}</label></li>)}</ul>
  </div>
}

/** The last pages of a book: what staff wrote, what is true of the list today, an index of authors, and the brands. */
function Colophon({ facts, index }: { facts: ListFacts; index: boolean }) {
  const { w, description, about, name } = facts, words = folioText(w.lang), authors = index ? authorsOf(facts) : null
  const told = description || about?.words || about?.prices, brands = about?.brands.links ?? []
  if (!told && !authors && !brands.length) return null
  return <div className="colophon">
    {told && <section aria-labelledby="about-list"><h2 id="about-list">{words.about(name)}</h2><div>
      {description && <Description source={description} />}
      {about?.words && <p>{about.words}</p>}
      {about?.prices && <p><Link href={about.prices.href} prefetch={false}>{about.prices.name}<Pending /></Link></p>}
    </div></section>}
    {authors && <section aria-labelledby="index"><h2 id="index">{words.authors}</h2><Index list={authors} lang={w.lang} /></section>}
    {/* Always, because search engines find a category's brand pages through these links. */}
    {brands.length > 0 && <section aria-labelledby="index-brands"><h2 id="index-brands">{about!.brands.name}</h2>
      {authors || !index ? <ul className="inrow"><Names list={brands} /></ul> : <Index list={brands} lang={w.lang} />}</section>}
  </div>
}
type Entry = { name: string; href: string; rel?: string }
const Index = ({ list, lang }: { list: Entry[]; lang: string }) =>
  <dl className="index">{letters(list, lang).map(([letter, list]) => <div key={letter}><dt aria-hidden>{letter}</dt>{list.map(({ name, href, rel }) => <dd key={href}><Link href={href} rel={rel} prefetch={false}>{name}<Pending /></Link></dd>)}</div>)}</dl>
/** Who wrote what is here, each a list of their own. Null when nothing has an author, and under a list with filters, as `about` is. */
function authorsOf({ w, query, about, found }: ListFacts): Entry[] | null {
  const group = about && found.filters?.groups.find((g) => g.key === AUTHOR)
  const authors = group?.kind === "choices" ? group.values.filter((v) => onePerson(v.name)) : []
  return authors.length < LEAST ? null : authors.slice(0, MOST).map((v) => ({ name: v.name, href: found.filters!.action + writeQuery({ ...query, page: 1, specs: { author: [v.value] } }), rel: "nofollow" }))
}
/** By first letter, as an index is. What begins with no letter stands first. */
function letters(list: Entry[], lang: string): [string, Entry[]][] {
  const by = new Map<string, Entry[]>()
  for (const x of [...list].sort((a, b) => a.name.localeCompare(b.name, lang))) {
    const first = x.name.normalize("NFD").charAt(0).toUpperCase(), letter = /\p{L}/u.test(first) ? first : "#"
    by.set(letter, [...(by.get(letter) ?? []), x])
  }
  return [...by]
}
