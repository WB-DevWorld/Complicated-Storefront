import Link from "next/link"
import { Fragment, type ReactNode, Suspense } from "react"
import { articlesOf } from "@/lib/articles"
import { countryName, languagesFor, listOfCountries } from "@/lib/countries"
import { brands, listing } from "@/lib/catalogue"
import { market, type Product } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"
import { contentText } from "@/text/content"
import { designText } from "@/text/designs"
import settings from "@/themes/folio/settings"
import { valuesOf } from "@/themes/settings"
import { Brand, Icon } from ".."
import { ArticleCards } from "../articles"
import { Arrows } from "../arrows"
import { BasketCount } from "../basket-count"
import { KeptCount } from "../catalogue/keep"
import { Products, type Selling, WaitingRail } from "../catalogue/product-card"
import type { Branch } from "../catalogue/tree"
import { Banner, said, ShopLinks, ShopNotice } from "../content"
import { Account, SearchForm } from "../header"
import { Menu } from "../menu"
import { Pending } from "../pending"
import type { CategoriesProps, LeadProps, Row, ShelvesProps } from "./home"
import { Tabs } from "./tabs"
import { Email } from "../email"
import { Deeper, type Foot, FootWays, navOf, type Side, type Way, WayBar, WayLink } from "../ways"

/** "Folio": a bookshop. Black on white, everything square, covers in ruled rows, a few panels in the shop's own colours. */
type Where = ReturnType<typeof place>
/** What staff chose for this theme. */
const ownSettings = (w: Where) => valuesOf(settings, w.shop.themeSettings.folio)
const COVERS = 3, WORDS = 7, PANELS = 4, PICKED = 3, ARTICLES = 4
/** So many letters fill a wide screen. Half of what passes by must, or a gap shows. */
const WIDE = 80

/** Whether staff put a link there already, so that it doesn't stand there twice. */
const listed = (w: Where, from: "menu" | "footer", to: string) => w.shop.content[from].some((l) => l.to === to)

export function FolioHeader({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w, nav = navOf(w, categories)
  const { phone, whatsapp } = shop.brand
  const places = <>
    <a href={listOfCountries(shop)}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{countryName(country, lang)}</a>
    {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} lang={l} href={`${shop.publicPath}/${country}/${l}`}>{new Intl.DisplayNames([l], { type: "language" }).of(l)}</a>)}
  </>
  const kinds = (ways: Way[]) => <ul className="kindred">{ways.map((c) => <li key={c.id}>
    <WayLink way={c} />
    {c.children.length > 0 && <details><summary><span className="unseen">{t.categories}: {c.name}</span><Icon name="next" /></summary>
      <ul>{c.children.map((x) => <li key={x.id}><WayLink way={x} /><Deeper way={x} /></li>)}</ul></details>}
  </li>)}</ul>
  const way = (to: string, name: string) => !listed(w, "menu", to) && <li><Link href={path + to} prefetch={false}>{name}</Link></li>
  const rest = (links: boolean) => <ul className="ways">
    {way("/products", t.allProducts)}{way("/quick-order", t.quickOrder)}{links && <ShopLinks w={w} from="menu" />}{way("/compare", t.compare)}
  </ul>
  /** The categories and, behind a second tab, the shop's other pages. A menu that staff made for this place stands alone, and without categories all of it is one list. */
  const chart = ({ ways, own, links }: Side) => own ? kinds(ways) : !ways.some((x) => x.handle) ? <>{ways.length > 0 && kinds(ways)}{rest(links)}</> : <Tabs label={t.mainMenu} tabs={[{ name: t.categories, href: `${path}/categories` }, { name: t.menu, href: path }]}>{[kinds(ways), rest(links)]}</Tabs>
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top" data-names={ownSettings(w).names}>
      <div className="masthead"><div className="wrap">
        <div className="places calls">
          {phone && <a href={`tel:${phone}`}>{phone}</a>}
          {whatsapp && <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a>}
          <Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link>
        </div>
        <div className="places">{places}</div>
      </div></div>
      <div className="finder"><div className="wrap">
        <div className="start"><Brand shop={shop} href={path} />
          <button type="button" className="all" popoverTarget="menu"><Icon name="menu" /><span>{categories.length > 0 ? t.allCategories : t.menu}</span></button></div>
        <SearchForm w={w} />
        <div className="end">
          <Account w={w} className="desk" />
          <Link className="desk" href={`${path}/saved`} prefetch={false}>{t.saved}<KeptCount shop={shop.id} list="saved" words={[t.countOne, t.countMany]} /><Pending /></Link>
          <Link className="bag-link" href={`${path}/basket`} prefetch={false}><Icon name="basket" /><span className="name">{t.basket}</span><BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
        </div>
      </div>{nav.bar && <div className="wrap ownbar"><WayBar w={w} ways={nav.bar} /></div>}</div>
    </header>
    <Menu label={t.mainMenu}>
      <div className="hand"><SearchForm w={w} /></div>
      <div className="chart" data-deep={nav.side.some((s) => s.ways.some((c) => c.children.length > 0)) || undefined}>
        {nav.side.map((s) => s.on ? <div key={s.on} className="side" data-on={s.on}>{chart(s)}</div> : <Fragment key="all">{chart(s)}</Fragment>)}
        <Suspense><MenuNewest w={w} /></Suspense>
      </div>
      <div className="hand places">{places}</div>
    </Menu>
  </>
}

/** In the open menu on a wide screen: a panel with the newest covers, and the products after those with their prices. Nothing while the shop's list can't be read. */
async function MenuNewest({ w }: { w: Where }) {
  const { shop, t, path } = w
  const found = await (async () => {
    const m = await market(shop, w.country)
    return m && { currency: m.region.currency_code, list: (await listing(shop, m.region, { sort: "newest", filters: { inStock: true }, limit: COVERS + PICKED, offset: 0 })).products }
  })().catch(() => null)
  const covers = found?.list.flatMap((p) => coverOf(w, p) ?? []).slice(0, COVERS) ?? []
  // A small shop shows its books in the list again rather than an empty one.
  const list = found && found.list.length >= COVERS + PICKED ? found.list.slice(-PICKED) : found?.list.slice(0, PICKED)
  return found && list && list.length > 0 && <div className="arrivals">
    <div className="banner"><div><h2>{t.newest}</h2><Link className="button" href={`${path}/products`} prefetch={false}>{t.seeAll}<span className="unseen">: {t.newest}</span></Link></div>
      <div className="covers">{covers.map((picture, i) => <span key={i}><Picture picture={picture} alt="" sizes="9rem" /></span>)}</div></div>
    <ul>{list.map((p) => <Pick key={p.id} p={p} selling={{ w, currency: found.currency, rates: null }} />)}</ul>
  </div>
}

export function FolioDock({ w }: { w: Where }) {
  const { shop, t, path } = w
  return <nav className="dock" aria-label={t.mainMenu}>
    <button type="button" popoverTarget="menu"><Icon name="menu" />{t.menu}</button>
    <Link href={`${path}/basket`} prefetch={false}><Icon name="basket" />{t.basket}<BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
    <Link href={`${path}/saved`} prefetch={false}><Icon name="heart" />{t.saved}<KeptCount shop={shop.id} list="saved" words={[t.countOne, t.countMany]} /><Pending /></Link>
    {shop.signIn ? <Account w={w} /> : <Link href={path} prefetch={false}><Icon name="home" />{t.home}<Pending /></Link>}
  </nav>
}

const coverOf = (w: Where, p?: Product) => p && picturesOf(p, null, w.shop)[0]

/**
 * Tall panels in a row that slides, beside the categories in large words. The panels are the staff's
 * banners, and otherwise the shop itself with its newest covers and then some of its categories.
 */
export function FolioLead({ w, top, banner, newest, examples }: LeadProps) {
  const { shop, country, lang, t, path } = w
  const name = `${shop.name} ${countryName(country, lang)}`, tagline = shop.brand.tagline[lang]
  const told = banner?.kind === "banners" ? banner.banners : banner ? [banner] : []
  const covers = newest.flatMap((p) => { const picture = coverOf(w, p); return picture ? [{ p, picture }] : [] })
  // A banner without a picture of its own: the first shows the newest covers, each other one the next cover.
  const still = (i: number) => {
    const own = i ? covers.slice(COVERS + i - 1, COVERS + i) : covers.slice(0, COVERS)
    return <span className={i ? "covers lone" : "covers"}>{own.map(({ p, picture }) => i ? <Picture key={p.id} picture={picture} alt="" sizes="15rem" /> : <span key={p.id}><Picture picture={picture} alt="" sizes="11rem" /></span>)}</span>
  }
  const shown = top.flatMap((c) => { const picture = pictureFor(w.shop, w.lang, "category", c.handle, examples.get(c.id)); return picture ? [{ c, picture }] : [] }).slice(0, PANELS)
  const wide = "(min-width: 1100px) 24rem, (min-width: 760px) 60vw, 100vw"
  return <>
    {told.length > 0 && <h1 className="unseen">{name}</h1>}
    <div className="front">
      {top.length > 0 && <nav aria-label={t.categories}><ul>{top.slice(0, WORDS).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link></li>)}</ul></nav>}
      <div className="slider"><div className="banners" role="group" aria-label={name} tabIndex={0}>
        {told.length > 0 ? told.map((b, i) => <Banner key={i} w={w} banner={b} first={i === 0} sizes={wide} still={still(i)} />) : <>
          <section className="banner"><div><h1>{name}</h1>{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>
            <ul className="covers">{covers.slice(0, COVERS).map(({ p, picture }, i) => <li key={p.id}><Link href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
              <Picture picture={picture} alt={productWords(p, country, lang).title} sizes="11rem" priority={i === 0} /></Link></li>)}</ul></section>
          {shown.map(({ c, picture }) => <section className="banner" key={c.id}><div><h2>{c.name}</h2><Link className="button" href={`${path}/categories/${c.handle}`} prefetch={false}>{t.seeAll}<span className="unseen">: {c.name}</span><Pending /></Link></div>
            <div className="covers lone"><Picture picture={picture} alt="" sizes="15rem" /></div></section>)}
        </>}
      </div><Arrows words={{ prev: t.prev, next: t.nextPage }} /></div>
    </div>
  </>
}

/** Every category with the cover of one of its products. Only where staff ask for the categories: the opening has them already. */
export function FolioCategories({ w, top, examples }: CategoriesProps) {
  const { t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
    <ul className="aisles">{top.map((c) => {
      const picture = pictureFor(w.shop, w.lang, "category", c.handle, examples.get(c.id))
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
        <span>{c.name}</span>{picture && <Picture picture={picture} alt="" sizes="6rem" />}<Pending />
      </Link></li>
    })}</ul>
  </section>
}

type Full = Row & { list: Product[] }
/** A row, then two short lists beside a panel, a band of large words, and the other categories one at a time. */
export function FolioShelves({ rows, selling, region }: ShelvesProps) {
  const first = rows[0]
  if (!first) return region && <Suspense><Makers selling={selling} region={region} /></Suspense>
  return <Suspense fallback={<section className="section"><header><h2>{first.name}</h2></header><WaitingRail /></section>}><Filled rows={rows} selling={selling} /></Suspense>
}
/** A shop without categories yet still gets its band: its own words, and the brands it sells. */
async function Makers({ selling: { w }, region }: { selling: Selling; region: NonNullable<ShelvesProps["region"]> }) {
  const tagline = w.shop.brand.tagline[w.lang], names = (await brands(w.shop, region).catch(() => null))?.brands.map((b) => b.name) ?? []
  const lines = [tagline, names.length > 2 && names.slice(0, WORDS * 2).join(" / ")].filter((x) => !!x) as string[]
  return lines.length > 0 && <Band lines={lines} pause={designText(w.lang).pause} />
}
async function Filled({ rows, selling }: ShelvesProps) {
  const { w } = selling, words = designText(w.lang)
  const all = (await Promise.all(rows.map(async (r): Promise<Full> => ({ ...r, list: await r.products() })))).filter((r) => r.list.length > 1)
  const [first, left, right, panel, ...rest] = all
  const picked = left && right && panel ? [left, right] : []
  // With enough of them the page ends as it began, with a row of its own.
  const last = rest.length > 3 ? rest.at(-1) : undefined, more = last ? rest.slice(0, -1) : rest
  const names = rows.length > 2 ? rows.map((r) => r.name) : [], tagline = w.shop.brand.tagline[w.lang], half = Math.ceil(names.length / 2)
  // Two lines that pass each other: the shop's own words and its categories, or the categories in two halves.
  const lines = (tagline ? [[tagline], names] : names.length > 5 ? [names.slice(0, half), names.slice(half)] : [names]).filter((x) => x.length).map((x) => x.join(" / "))
  const plain = picked.length ? (more.length > 1 ? [] : more) : all.slice(1)
  return <>
    {first && <Shown row={first} selling={selling} />}
    {picked.length > 0 && <section className="section picks" aria-labelledby="picks">
      <div><h2 id="picks">{words.picks}</h2><p>{words.picksMore}</p>
        <div className="short-lists">{picked.map((r) => <div key={r.href}><h3><Link href={r.href} prefetch={false}>{r.name}<Pending /></Link></h3>
          <ul>{r.list.slice(0, PICKED).map((p) => <Pick key={p.id} p={p} selling={selling} />)}</ul></div>)}</div></div>
      <Shown row={panel!} selling={selling} className="stage" />
    </section>}
    {plain.map((r) => <Shown key={r.href} row={r} selling={selling} />)}
    {lines.length > 0 && <Band lines={lines} pause={words.pause} />}
    {picked.length > 0 && more.length > 1 && <section className="section bykind" aria-labelledby="by-kind">
      <header><h2 id="by-kind">{words.byCategory}</h2></header>
      <Tabs label={words.byCategory} tabs={more.map(({ name, href }) => ({ name, href }))}>{more.map((r) => <Products key={r.href} list={r.list} rail {...selling} />)}</Tabs>
    </section>}
    {last && <Shown row={last} selling={selling} />}
  </>
}
function Shown({ row: { name, href, list }, selling, className = "section" }: { row: Full; selling: Selling; className?: string }): ReactNode {
  return <section className={className} aria-label={name}>
    <header><h2>{name}</h2><Link href={href} prefetch={false}>{selling.w.t.seeAll}<span className="unseen">: {name}</span><Pending /></Link></header>
    <Products list={list} rail {...selling} />
  </section>
}
function Pick({ p, selling: { w, currency } }: { p: Product; selling: Selling }) {
  const amounts = p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? [])
  return <li><Link href={`${w.path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
    <Picture picture={coverOf(w, p)} alt="" sizes="7rem" />
    <span className="told"><span className="name">{productWords(p, w.country, w.lang).title}</span>
      {amounts.length > 0 && <span>{amounts.some((a) => a !== amounts[0]) && <span className="soft">{w.t.from} </span>}<span className="price">{money(Math.min(...amounts), currency, w.lang)}</span></span>}</span>
    <Pending />
  </Link></li>
}
/** The newest articles, on black and right above the footer, on every page. Where a page shows articles of its own, the stylesheet leaves these out. */
export function FolioClosing({ w }: { w: Where }) {
  const list = ownSettings(w).articles ? articlesOf(w.shop).slice(0, ARTICLES) : [], t = contentText(w.lang)
  const part = w.shop.content.home.find((x) => x.kind === "articles"), title = part && said(w.shop, part.title, w.lang)
  return list.length > 0 && <section className="closing" aria-labelledby="closing"><div className="wrap">
    <header><h2 id="closing" lang={title && title.lang !== w.lang ? title.lang : undefined}>{title?.words ?? t.articles}</h2><Link href={`${w.path}/articles`} prefetch={false}>{w.t.seeAll}<span className="unseen">: {t.articles}</span><Pending /></Link></header>
    <ArticleCards w={w} list={list} level="h3" />
  </div></section>
}
/** Large words that pass by. They say nothing that the page doesn't say elsewhere, and anybody can stop them. */
function Band({ lines, pause }: { lines: string[]; pause: string }) {
  return <div className="band"><label><input type="checkbox" className="unseen" /><span className="unseen">{pause}</span><span className="bars" aria-hidden /></label>
    {lines.map((line, i) => <div key={i} aria-hidden>{Array.from({ length: 2 * Math.ceil(WIDE / line.length) }, (_, n) => <span key={n}>{line} / </span>)}</div>)}</div>
}

/** The shop's own pages elsewhere, by the name people know. Others in the shop's record are for search engines only. */
const NETWORKS: Record<string, string> = { "facebook\\.com": "Facebook", "instagram\\.com": "Instagram", "threads\\.(net|com)": "Threads", "youtube\\.com": "YouTube", "tiktok\\.com": "TikTok", "(x|twitter)\\.com": "X", "linkedin\\.com": "LinkedIn", "pinterest\\.com": "Pinterest" }
export function FolioFooter({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w, { foot } = navOf(w, categories)
  const { phone, whatsapp, email, tagline } = shop.brand
  const follow = (shop.brand.sameAs ?? []).flatMap((href) => { const name = Object.entries(NETWORKS).find(([host]) => new RegExp(`(^|\\.)${host}$`).test(new URL(href).hostname))?.[1]; return name ? [{ name, href }] : [] })
  const pays = [...new Set(shop.payments.flatMap((p) => p.label[lang] ?? []))]
  const Part = ({ name, on, children }: { name: string; on?: Foot["on"]; children: ReactNode }) => <details data-on={on}><summary><h2>{name}</h2><Icon name="next" /></summary><ul>{children}</ul></details>
  return <footer className="foot">
    <div className="wrap cols">
      <div className="about"><p className="motto">{tagline[lang] ?? shop.name}</p>
        <p><a className="button" href={listOfCountries(shop)}>{t.shopIn} {countryName(country, lang)}. {t.changeCountry}</a></p></div>
      {foot ? foot.map((f) => <Part key={f.id} name={f.title ?? contentText(lang).information} on={f.on}><FootWays ways={f.ways} /></Part>) : <>{categories.length > 0 && <Part name={t.categories}>{categories.slice(0, WORDS).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link></li>)}</Part>}
      <Part name={contentText(lang).information}><ShopLinks w={w} from="footer" />{!listed(w, "footer", "/quick-order") && <li><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></li>}</Part></>}
      {(phone || whatsapp || email) && <Part name={t.contact}>
        {phone && <li><a href={`tel:${phone}`}>{phone}</a></li>}
        {whatsapp && <li><a href={`https://wa.me/${whatsapp}`}>WhatsApp</a></li>}
        {email && <li><Email to={email} /></li>}
      </Part>}
      {follow.length > 0 && <Part name={designText(lang).follow}>{follow.map(({ name, href }) => <li key={href}><a href={href} rel="noopener">{name}</a></li>)}</Part>}
    </div>
    <div className="wrap last"><p>© {new Date().getFullYear()} {shop.name}</p><Brand shop={shop} href={path} />{pays.length > 0 && <ul>{pays.map((p) => <li key={p}>{p}</li>)}</ul>}</div>
  </footer>
}
