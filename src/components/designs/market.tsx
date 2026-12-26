import Link from "next/link"
import { Fragment, type ReactNode, Suspense } from "react"
import { openingOf, pointsOf } from "@/commerce/points"
import { brands, listing } from "@/lib/catalogue"
import { countryName, languagesFor, listOfCountries } from "@/lib/countries"
import type { Product, Region } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { openHoursOf, placeOf } from "@/lib/signals"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import { plain, productWords } from "@/seo/words"
import { designText } from "@/text/designs"
import { Brand, Icon, Pending } from ".."
import { BasketCount } from "../basket-count"
import { Products, WaitingRail } from "../catalogue/product-card"
import { KeptCount } from "../catalogue/keep"
import { Hours } from "../catalogue/signals"
import type { Branch } from "../catalogue/tree"
import { Banner, FooterLinks, said, ShopLinks, ShopNotice } from "../content"
import { Account, SearchForm } from "../header"
import { Fold, Menu } from "../menu"
import type { CategoriesProps, LeadProps, NewestProps, SceneProps, ShelvesProps } from "./home"
import { OpenNow } from "../open-now"
import { Slides } from "./slides"
import { Tabs } from "./tabs"
import { Email } from "../email"
import { FootColumns, navOf, WayBar, WayLink } from "../ways"

/** "Market": a large store with many departments. Square, close together, everything in reach from a bar in the shop's colour. */
type Where = ReturnType<typeof place>
const SHELVES = 5, SIDES = 2, FEW = 4, LISTED = 8, ROWS = 12, BESIDE = 3, POINTS = 3

export function MarketHeader({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w
  const { phone, whatsapp } = shop.brand, spot = placeOf(w), open = openHoursOf(w), words = designText(lang), nav = navOf(w, categories)
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        <Brand shop={shop} href={path} />
        <div className="places">
          <a href={listOfCountries(shop)}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{countryName(country, lang)}</a>
          {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} lang={l} href={`${shop.publicPath}/${country}/${l}`}>{new Intl.DisplayNames([l], { type: "language" }).of(l)}</a>)}
        </div>
        {spot && <details className="visit"><summary>{t.visitUs}<Icon name="next" /></summary><div className="panel"><Hours spot={spot} t={t} /></div></details>}
        {open && <OpenNow terms={open} words={{ until: words.openUntil, closed: words.closedNow }} />}
        <div className="places calls">
          {phone && <a href={`tel:${phone}`}>{phone}</a>}
          {whatsapp && <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a>}
          <Account w={w} />
        </div>
      </div></div>
      <div className="finder"><div className="wrap">
        {nav.opens && <button type="button" className="all" popoverTarget="menu"><Icon name="menu" /><Icon name="grid" /><span>{nav.called(t.allCategories, "computer")}</span><Icon name="next" /></button>}
        {nav.bar ? <WayBar w={w} ways={nav.bar} /> : <nav className="desk quicklinks" aria-label={t.mainMenu}><ul>
          {shop.content.menu.length > 0 ? <ShopLinks w={w} from="menu" />
            : categories.length > 0 ? categories.slice(0, SHELVES).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link></li>)
              : <><li><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></li><li><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}<Pending /></Link></li></>}
        </ul></nav>}
        <SearchForm w={w} />
        <Mine w={w} className="desk ring" />
      </div></div>
    </header>
    <MarketMenu w={w} categories={categories} />
  </>
}
/** What somebody put aside, compares and buys, each with how many. The bottom bar has WhatsApp in the place of comparing, in a shop that has it. */
function Mine({ w: { shop, t, path }, className, dock }: { w: Where; className?: string; dock?: boolean }) {
  return <>
    <Link className={className} href={`${path}/saved`} prefetch={false}><Icon name="heart" /><span>{t.saved}</span><KeptCount shop={shop.id} list="saved" words={[t.countOne, t.countMany]} /><Pending /></Link>
    {dock ? shop.brand.whatsapp && <a href={`https://wa.me/${shop.brand.whatsapp}`}><Icon name="whatsapp" /><span>WhatsApp</span></a>
      : <Link className={className} href={`${path}/compare`} prefetch={false}><Icon name="compare" /><span>{t.compare}</span><KeptCount shop={shop.id} list="compare" words={[t.countOne, t.countMany]} /><Pending /></Link>}
    <Link className={className} href={`${path}/basket`} prefetch={false}><Icon name="basket" /><span>{t.basket}</span><BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
  </>
}
/** On a computer the categories stand on the left, and what is in one opens beside them. On a phone it is a drawer that folds. */
function MarketMenu({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w, nav = navOf(w, categories)
  // Staff may have put these in the menu themselves.
  const theirs = (tail: string) => shop.content.menu.some((l) => l.to === tail), more = categories.length > ROWS ? "/categories" : "/products"
  return <Menu label={nav.called(t.allCategories)} hover>
    <button type="button" className="plain shut" popoverTarget="menu" popoverTargetAction="hide"><Icon name="close" />{t.close}</button>
    {nav.side.map((s) => <Fragment key={s.on ?? "all"}><ul className="depts" data-on={s.on}>
      {(s.own ? s.ways : [...s.ways.filter((x) => !x.own).slice(0, ROWS), ...s.ways.filter((x) => x.own)]).map((c) => <li key={c.id}>
        <WayLink way={c} />
        {c.children.length > 0 && <><Fold label={`${t.seeAll}: ${c.name}`} /><div className="inside">
          {c.href && <p><WayLink way={c} /></p>}
          <ul>{c.children.map((x) => <li key={x.id}><WayLink way={x} />
            {x.children.length > 0 && <ul>{x.children.map((y) => <li key={y.id}><WayLink way={y} /></li>)}</ul>}</li>)}</ul>
        </div></>}
      </li>)}
      {!s.own && (categories.length > 0 || !theirs(more)) && <li><Link href={path + more} prefetch={false}>{categories.length > ROWS ? t.allCategories : t.allProducts}</Link></li>}
    </ul>
    <ul className="rest" data-on={s.on}>{s.links && <ShopLinks w={w} from="menu" />}{!s.own && !theirs("/quick-order") && <li><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></li>}
      {!s.own && !theirs("/compare") && <li><Link href={`${path}/compare`} prefetch={false}>{t.compare}</Link></li>}
      <li><a href={listOfCountries(shop)}>{t.shopIn} {countryName(country, lang)}. {t.changeCountry}</a></li></ul></Fragment>)}
  </Menu>
}
/** At the thumb on a phone: the menu, and what is one's own. On a list the stylesheet also shows its filters, in the place of WhatsApp. */
export function MarketDock({ w }: { w: Where }) {
  return <nav className="dock" aria-label={w.t.mainMenu}>
    <button type="button" className="plain" popoverTarget="menu"><Icon name="menu" />{w.t.menu}</button>
    <button type="button" className="plain narrowing" popoverTarget="filters"><Icon name="filter" />{w.t.filters}</button>
    <Mine w={w} dock />
    <Account w={w} />
  </nav>
}

/**
 * The first screen: something large, with two smaller things beside it. Staff's banners when there
 * are some, and otherwise the shop's name with its newest product, beside its first categories.
 */
export function MarketLead({ w, top, banner, newest, examples, counts }: LeadProps) {
  const { shop, country, lang, t, path } = w
  const name = `${shop.name} ${countryName(country, lang)}`, tagline = shop.brand.tagline[lang]
  const told = (banner?.kind === "banners" ? banner.banners : banner ? [banner] : []).flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, name: title.words }] : [] })
  const small = told.length > SIDES ? told.slice(-SIDES) : told.slice(1), large = told.slice(0, told.length - small.length)
  const shown = small.length ? [] : top.flatMap((c) => { const picture = pictureFor(shop, lang, "category", c.handle, examples.get(c.id)); return picture ? [{ c, picture }] : [] }).slice(0, SIDES)
  const star = newest.find((p) => picturesOf(p, null, shop).length)
  const wide = "(min-width: 900px) 55rem, 100vw"
  /** Without a picture from staff: a product of the category the banner leads to, or the newest one. */
  const still = (b: (typeof told)[number]["b"], first?: boolean) => {
    const c = top.find((x) => b.button?.to === `/categories/${x.handle}`)
    const picture = c ? pictureFor(shop, lang, "category", c.handle, examples.get(c.id)) : first && star ? picturesOf(star, null, shop)[0] : undefined
    return picture && <Picture picture={picture} alt="" sizes="(min-width: 900px) 28rem, 60vw" priority={first} />
  }
  return <div className="opening">
    {told.length > 0 && <h1 className="unseen">{name}</h1>}
    <div className="large">
      {large.length > 1 ? <Slides label={name} names={large.map((x) => x.name)} turn={{ prev: t.prev, next: t.nextPage }}>{large.map(({ b }, i) => <Banner key={i} w={w} banner={b} first={i === 0} sizes={wide} still={still(b, i === 0)} />)}</Slides>
        : large[0] ? <Banner w={w} banner={large[0].b} first sizes={wide} still={still(large[0].b, true)} />
        : <div className="hello"><div><h1>{name}</h1>{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>
          {star && <Link className="show" href={`${path}/products/${encodeURIComponent(star.handle)}`} prefetch={false} aria-label={star.title}><Picture picture={picturesOf(star, null, shop)[0]} alt="" sizes="(min-width: 900px) 28rem, 60vw" priority /><Pending /></Link>}</div>}
    </div>
    {small.length > 0 && <div className="sides">{small.map(({ b }, i) => <Banner key={i} w={w} banner={b} sizes="(min-width: 900px) 28rem, 100vw" still={still(b)} />)}</div>}
    {shown.length > 0 && <div className="sides">{shown.map(({ c, picture }) => <Link className="side" key={c.id} href={`${path}/categories/${c.handle}`} prefetch={false}>
      <span><strong>{c.name}</strong><span>{designText(lang).products(counts.get(c.id) ?? 0)}</span></span><Picture picture={picture} alt="" sizes="14rem" /><Pending />
    </Link>)}</div>}
  </div>
}

/** Categories as round pictures, with how much there is in each. */
export function MarketCategories({ w, top, examples, counts }: CategoriesProps) {
  const { shop, lang, t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}<Pending /></Link></header>
    <ul className="circles">{top.map((c) => {
      const n = counts.get(c.id)
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
        <span className="round"><Picture picture={pictureFor(shop, lang, "category", c.handle, examples.get(c.id))} alt="" sizes="7rem" /></span><strong>{c.name}</strong>{n !== undefined && <span className="soft">{designText(lang).products(n)}</span>}<Pending />
      </Link></li>
    })}</ul>
  </section>
}

/** The newest products. Rows that staff put right behind them share their place, one tab for each. */
export function MarketNewest({ newest, rows, selling, first }: NewestProps) {
  const { t, path } = selling.w, label = t.newest
  if (!rows.length) return <section className="section" aria-labelledby="newest">
    <header><h2 id="newest">{label}</h2><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></header>
    <Products list={newest} rail first={first} {...selling} />
  </section>
  return <section className="section tabbed" aria-labelledby="newest">
    <header><h2 id="newest">{t.products}</h2></header>
    <Tabs label={t.products} tabs={[{ name: label, href: `${path}/products` }, ...rows.map(({ name, href }) => ({ name, href }))]}>{[
      <Products key="newest" list={newest} rail first={first} {...selling} />,
      ...rows.map((r) => <Suspense key={r.href} fallback={<WaitingRail />}><Late row={r} selling={selling} /></Suspense>)]}</Tabs>
  </section>
}
async function Late({ row, selling }: { row: NewestProps["rows"][number]; selling: NewestProps["selling"] }) {
  const list = await row.products()
  return list.length ? <Products list={list} rail {...selling} /> : <p>{selling.w.t.empty}</p>
}

/** Two banners further down the page: a large picture beside products of the category it leads to, and the second under those. */
export function MarketScene({ w, banners: [large, small], row, selling }: SceneProps) {
  return <section className="scene"><div className="idea"><Banner w={w} banner={large} sizes="(min-width: 900px) 42rem, 100vw" /></div>
    <div className="along"><header><h2>{row.name}</h2><Link href={row.href} prefetch={false}>{w.t.seeAll}<span className="unseen">: {row.name}</span><Pending /></Link></header>
      <Suspense fallback={<WaitingRail />}><Beside row={row} selling={selling} /></Suspense>
      <Banner w={w} banner={small} sizes="10rem" /></div>
  </section>
}
async function Beside({ row, selling }: Pick<SceneProps, "row" | "selling">) {
  return <Products list={(await row.products()).slice(0, BESIDE)} rail {...selling} />
}

/** The first categories in one place: their names on the left, a few products of the chosen one on the right. */
export function MarketShelves({ rows, selling, newest = [], region }: ShelvesProps) {
  const words = designText(selling.w.lang).byCategory
  return <><Closer newest={newest} selling={selling} region={region} />{rows.length > 0 && <Suspense fallback={<section className="section"><header><h2>{words}</h2></header><WaitingRail /></section>}><Filled rows={rows} words={words} selling={selling} /></Suspense>}{region && <Suspense><Makers w={selling.w} region={region} /></Suspense>}</>
}
/** One product with what its maker says about it in short points, and beside it others of its kind when there are enough. Not the one in the opening, and none when no description has such a list. */
function Closer({ newest, selling, region }: Pick<ShelvesProps, "newest" | "selling" | "region"> & { newest: Product[] }) {
  const { w, currency } = selling, { shop, country, lang, path } = w, words = designText(lang), star = newest.find((p) => picturesOf(p, null, shop).length)
  for (const p of newest) {
    const [picture, second] = picturesOf(p, null, shop), own = productWords(p, country, lang), { points, rest } = pointsOf(own.description)
    if (p === star || !picture || points.length < POINTS) continue
    const href = `${path}/products/${encodeURIComponent(p.handle)}`, prices = p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? []), least = Math.min(...prices)
    const about = <section className="section spotlit" aria-labelledby="closer">
      <Link className="views" href={href} prefetch={false} tabIndex={-1} aria-hidden><Picture picture={picture} alt="" sizes="(min-width: 900px) 28rem, 100vw" />{second && <Picture picture={second} alt="" sizes="14rem" />}</Link>
      <div><p className="soft">{words.closer}</p><h2 id="closer">{own.title}</h2>
        {plain(rest) && <p>{openingOf(rest, 180)}</p>}
        <ul>{points.slice(0, 6).map((x) => <li key={x}>{x}</li>)}</ul>
        {prices.length > 0 && <p className="price">{Math.max(...prices) > least && <span className="soft">{w.t.from} </span>}{money(least, currency, lang)}</p>}
        <Link className="button" href={href} prefetch={false}>{words.seeProduct}<span className="unseen">: {own.title}</span><Pending /></Link></div>
    </section>
    const groups = p.categories?.toReversed() ?? []
    return region && groups.length ? <Suspense fallback={about}><Paired about={about} but={[p.id, star?.id]} groups={groups} region={region} selling={selling} /></Suspense> : about
  }
  return null
}
/** Beside others of its narrowest category with enough that can be bought now. Alone and wide when none has. */
async function Paired({ about, but, groups, region, selling }: { about: ReactNode; but: (string | undefined)[]; groups: { id: string; name: string; handle: string }[]; region: Region; selling: ShelvesProps["selling"] }) {
  const { shop, t, path } = selling.w
  const rows = await Promise.all(groups.map(async (group) => ({ group, list: await listing(shop, region, { categoryIds: [group.id], filters: { inStock: true }, sort: "newest", limit: BESIDE + but.length, offset: 0 })
    .then((found) => found.products.filter((p) => !but.includes(p.id)).slice(0, BESIDE), () => []) })))
  const near = rows.find((r) => r.list.length === BESIDE)
  if (!near) return about
  const { group, list } = near
  return <div className="pairing">{about}<section className="along" aria-labelledby="same-kind">
    <header><h2 id="same-kind">{group.name}</h2><Link href={`${path}/categories/${group.handle}`} prefetch={false}>{t.seeAll}<span className="unseen">: {group.name}</span><Pending /></Link></header>
    <Products list={list} rail {...selling} />
  </section></div>
}
/** The makers, each with one of their products, in the round pictures of the categories. */
async function Makers({ w, region }: { w: Where; region: Region }) {
  const { shop, lang, t, path } = w, largest = (await brands(shop, region)).brands.toSorted((a, b) => b.count - a.count).slice(0, ROWS / 2)
  if (largest.length < POINTS) return null
  const examples = await Promise.all(largest.map((b) => listing(shop, region, { brands: b.names, filters: { inStock: true }, sort: "newest", limit: 1, offset: 0 }).catch(() => null)))
  return <section aria-labelledby="makers-row" className="section">
    <header><h2 id="makers-row">{t.brands}</h2><Link href={`${path}/brands`} prefetch={false}>{t.seeAll}<Pending /></Link></header>
    <ul className="circles">{largest.map((b, i) => <li key={b.handle}><Link href={`${path}/brands/${b.handle}`} prefetch={false}>
      <span className="round"><Picture picture={pictureFor(shop, lang, "brand", b.handle, examples[i]?.products[0])} alt="" sizes="7rem" /></span><strong>{b.name}</strong><span className="soft">{designText(lang).products(b.count)}</span><Pending />
    </Link></li>)}</ul>
  </section>
}
async function Filled({ rows, words, selling }: ShelvesProps & { words: string }) {
  const all = (await Promise.all(rows.map(async (r) => ({ ...r, list: (await r.products()).slice(0, FEW) })))).filter((r) => r.list.length > 1)
  if (!all.length) return null
  return <section className="section bykind" aria-labelledby="by-kind">
    <header><h2 id="by-kind">{words}</h2></header>
    <Tabs label={words} tabs={all.map(({ name, href }) => ({ name, href }))}>{all.map((r) => <Products key={r.href} list={r.list} rail {...selling} />)}</Tabs>
  </section>
}

export function MarketFooter({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w
  const { phone, whatsapp, email, tagline } = shop.brand
  const { foot } = navOf(w, categories), words = designText(lang), reach = Boolean(phone || whatsapp), spot = placeOf(w, "short")
  const pays = [...new Set(shop.payments.flatMap((p) => p.label[lang] ?? []))]
  return <footer className="foot">
    {reach && <div className="askus"><div className="wrap">
      <div><h2>{words.help}</h2><p>{words.helpMore}</p></div>
      <div className="row">{whatsapp && <a className="button" href={`https://wa.me/${whatsapp}`}>WhatsApp</a>}{phone && <a className="button" href={`tel:${phone}`}>{phone}</a>}</div>
    </div></div>}
    <div className="wrap parts">
      <div><Brand shop={shop} href={path} />{tagline[lang] && <p>{tagline[lang]}</p>}
        <p><a href={listOfCountries(shop)}>{t.shopIn} {countryName(country, lang)}. {t.changeCountry}</a></p>
        <p><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></p></div>
      {foot ? <FootColumns foot={foot} /> : categories.length > 0 && <div className="twice"><h2>{t.categories}</h2><ul>
        {categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link></li>)}
      </ul></div>}
      {!foot && <FooterLinks w={w} />}
      {(reach || email || spot) && <div className="reach"><h2>{t.contact}</h2><ul>
        {phone && <li><Icon name="help" /><a href={`tel:${phone}`}>{phone}</a></li>}
        {whatsapp && <li><Icon name="help" /><a href={`https://wa.me/${whatsapp}`}>WhatsApp</a></li>}
        {email && <li><Icon name="mail" /><Email to={email} /></li>}
      </ul>{spot && <Hours spot={spot} t={t} />}</div>}
    </div>
    <div className="last"><div className="wrap"><p>© {new Date().getFullYear()} {shop.name}</p>{pays.length > 0 && <ul>{pays.map((p) => <li key={p}>{p}</li>)}</ul>}</div></div>
  </footer>
}
