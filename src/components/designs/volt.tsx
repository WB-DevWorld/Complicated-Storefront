import Link from "next/link"
import { type ReactNode, Suspense } from "react"
import { kindOf } from "@/commerce/extras"
import { brandHandle, listing } from "@/lib/catalogue"
import { countryName, languagesFor, listOfCountries } from "@/lib/countries"
import { market, sale } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf, type Shown } from "@/media/pictures"
import { contentText } from "@/text/content"
import { designText } from "@/text/designs"
import { Brand, Icon, Pending } from ".."
import { brief } from "../catalogue/brief"
import { BasketCount } from "../basket-count"
import { Products, type Selling, WaitingRail } from "../catalogue/product-card"
import { KeptCount } from "../catalogue/keep"
import { writeQuery } from "../catalogue/query"
import type { Branch } from "../catalogue/tree"
import { Banner, said, ShopLinks, ShopNotice } from "../content"
import { Account, SearchForm } from "../header"
import { type CategoriesProps, type LeadProps, type Row, Shelf, type ShelvesProps, type TitleProps } from "./home"
import { Slides } from "./slides"
import { Tabs } from "./tabs"
import { Fold, HoverMenu } from "./volt-parts"
import { Email } from "../email"
import { FootWays, Named, navOf, WayBar, WayLink } from "../ways"

/** "Volt": a shop for machines and electronics. Grey header, rounded panels, and a start with everything at hand. */
type Where = ReturnType<typeof place>
/** TABS categories share one place, and the next ones get a row of ROW products each, but the one at FEATURE a panel. ROW fills a wide screen from side to side. */
const KINDS = 8, BRANDS = 7, FEW = 3, TABS = 3, ROW = 6, STARS = 2, FEATURE = 1, UNDER = 8, LINKS = 6, SHOWN = 3
/** Lower prices get a place of their own when at least LEAST products have one: the best large, OFFERS more beside it. */
const LEAST = 4, OFFERS = 6, LOOKED = 60

/** The banner fills its frame, which is taller than most pictures. */
const WIDE = "(min-width: 900px) 60rem, 150vw"

/** The first word in the shop's colour, as a mark of this design. */
export function VoltTitle({ children, id }: TitleProps) {
  const [first, ...rest] = children.split(" ")
  return <h2 id={id}><span className="spark">{first}</span>{rest.length > 0 && ` ${rest.join(" ")}`}</h2>
}

/** Beside the name in the top line: the country and the other languages. */
function Places({ w: { shop, country, lang, t } }: { w: Where }) {
  return <>
    <a href={listOfCountries(shop)}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{countryName(country, lang)}</a>
    {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} lang={l} href={`${shop.publicPath}/${country}/${l}`}>{new Intl.DisplayNames([l], { type: "language" }).of(l)}</a>)}
  </>
}
/** On a phone one line with the menu, the name and the search, which opens the menu too. On a computer a thin line, and under it the one that stays. */
export function VoltHeader({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, t, path } = w, nav = navOf(w, categories)
  const { phone, whatsapp } = shop.brand
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        <button type="button" className="open" popoverTarget="menu" aria-label={t.mainMenu}><Icon name="menu" /></button>
        <Brand shop={shop} href={path} />
        <div className="places calls">
          {phone && <a href={`tel:${phone}`}>{phone}</a>}
          {whatsapp && <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a>}
        </div>
        <div className="places wide">
          {nav.bar ? <WayBar w={w} ways={nav.bar} /> : shop.content.menu.length > 0 && <nav aria-label={t.mainMenu}><ul><ShopLinks w={w} from="menu" /></ul></nav>}
          <Places w={w} />
        </div>
        <div className="places short"><button type="button" className="open" popoverTarget="menu" aria-label={t.search}><Icon name="search" /></button><Account w={w} /></div>
      </div></div>
      <div className="finder"><div className="wrap">
        <Brand shop={shop} href={path} />
        {nav.opens && <button type="button" className="all" popoverTarget="menu"><Icon name="grid" />{nav.called(t.categories, "computer")}<Icon name="next" /></button>}
        <SearchForm w={w} />
        <Link className="outline" href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}<Pending /></Link>
        <Account w={w} className="round" />
        <Link className="round" href={`${path}/compare`} prefetch={false}><Icon name="compare" /><span className="unseen">{t.compare}</span><KeptCount shop={shop.id} list="compare" words={[t.countOne, t.countMany]} /><Pending /></Link>
        <Link className="round" href={`${path}/saved`} prefetch={false}><Icon name="heart" /><span className="unseen">{t.saved}</span><KeptCount shop={shop.id} list="saved" words={[t.countOne, t.countMany]} /><Pending /></Link>
        <Link className="round dark" href={`${path}/basket`} prefetch={false}><Icon name="basket" /><span className="unseen">{t.basket}</span><BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
      </div></div>
    </header>
    <VoltMenu w={w} categories={categories} />
  </>
}

/** The pages every shop has, unless staff have a link to them in the same list. Comparing stands in the menu only. */
function Always({ w: { shop, t, path }, from }: { w: Where; from: "menu" | "footer" }) {
  return [["/products", t.allProducts], ["/quick-order", t.quickOrder], ["/compare", t.compare]].filter(([to]) => (from === "menu" || to !== "/compare") && !shop.content[from].some((l) => l.to === to))
    .map(([to, name]) => <li key={to}><Link href={path + to} prefetch={false}>{name}</Link></li>)
}

/**
 * One menu, two shapes. On a computer the first level stands on the shop's colour, and what is under the
 * chosen one beside it. On a phone it is a drawer: the search, then the categories or the other links.
 */
function VoltMenu({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, t, path } = w, { phone, whatsapp } = shop.brand, { side, opens, called } = navOf(w, categories), first = called(t.categories), then = designText(w.lang).menu
  return <HoverMenu label={t.mainMenu} sides={opens ? [first, first === then ? contentText(w.lang).others : then] : undefined} close={t.close} search={<SearchForm w={w} />}>
    {opens && side.map((s) => <ul key={s.on ?? "all"} className="first" data-on={s.on}>{s.ways.map((c) => { const own = c.handle && pictureFor(shop, w.lang, "category", c.handle); return <li key={c.id}>
      <WayLink way={c}>{own && <Picture picture={own} alt="" sizes="2rem" />}<span><Named way={c} /></span>{c.children.length > 0 && <Icon name="next" />}</WayLink>
      <div className="below">
        <WayLink className="title" way={c} />
        {c.children.length > 0 && <ul>{c.children.map((x) => <li key={x.id}><WayLink way={x} />
          {x.children.length > 0 && <ul>{(x.own ? x.children : x.children.slice(0, UNDER)).map((y) => <li key={y.id}><WayLink way={y} /></li>)}</ul>}
        </li>)}</ul>}
      </div>
    </li> })}</ul>)}
    <div className="second"><ul>
      {!side.every((s) => s.own) && <Always w={w} from="menu" />}
      {side.some((s) => s.links) && <ShopLinks w={w} from="menu" />}
      {phone && <li><a href={`tel:${phone}`}>{phone}</a></li>}
      {whatsapp && <li><a href={`https://wa.me/${whatsapp}`}>WhatsApp</a></li>}
    </ul><div className="places"><Places w={w} /></div></div>
  </HoverMenu>
}

/** At the thumb: the menu, the two lists somebody fills, each with how many are on it, and WhatsApp in a shop that has it. Comparing is in the menu. */
export function VoltDock({ w }: { w: Where }) {
  const { shop, t, path } = w
  return <nav className="dock" aria-label={t.mainMenu}>
    <button type="button" popoverTarget="menu"><Icon name="menu" />{designText(w.lang).menu}</button>
    <Link href={`${path}/saved`} prefetch={false}><Icon name="heart" />{t.saved}<KeptCount shop={shop.id} list="saved" words={[t.countOne, t.countMany]} /><Pending /></Link>
    {shop.brand.whatsapp && <a href={`https://wa.me/${shop.brand.whatsapp}`}><Icon name="whatsapp" />WhatsApp</a>}
    <Link href={`${path}/basket`} prefetch={false}><Icon name="basket" />{t.basket}<BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
  </nav>
}

/** The shop on the left, two lists of links, and a card in the shop's colour with the ways to ask. */
export function VoltFooter({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w
  const { phone, whatsapp, email, tagline } = shop.brand
  const { foot } = navOf(w, categories), words = designText(lang), pays = [...new Set(shop.payments.flatMap((p) => p.label[lang] ?? []))]
  return <footer className="foot">
    <div className="wrap">
      <div className="about"><Brand shop={shop} href={path} />{tagline[lang] && <p>{tagline[lang]}</p>}
        <p><strong>{t.shopIn} {countryName(country, lang)}</strong><br /><a href={listOfCountries(shop)}>{t.changeCountry}</a></p>
        {(phone || email) && <p><strong>{t.contact}</strong>{phone && <><br /><a href={`tel:${phone}`}>{phone}</a></>}{email && <><br /><Email to={email} /></>}</p>}</div>
      {foot ? foot.map((f) => <Fold key={f.id} name={f.title ?? contentText(lang).information} on={f.on}><ul><FootWays ways={f.ways} /></ul></Fold>) : <><Fold name={contentText(lang).information}><ul><Always w={w} from="footer" /><ShopLinks w={w} from="footer" /></ul></Fold>
      {categories.length > 0 && <Fold name={t.categories}><ul>{categories.slice(0, LINKS).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link></li>)}</ul></Fold>}</>}
      {(whatsapp || phone || email) && <div className="askus"><h2>{words.help}</h2><p>{words.helpMore}</p>
        {whatsapp ? <a className="button" href={`https://wa.me/${whatsapp}`}>WhatsApp</a> : phone ? <a className="button" href={`tel:${phone}`}>{phone}</a> : <Email to={email!} className="button" />}</div>}
    </div>
    <div className="last"><div className="wrap"><p>© {new Date().getFullYear()} {shop.name}</p>{pays.length > 0 && <ul>{pays.map((p) => <li key={p}>{p}</li>)}</ul>}</div></div>
  </footer>
}

/** The first screen: the kinds of product, the shop's banners or its name, and the newest product. */
export function VoltLead({ w, top, banner, newest, brands: makers, selling, examples }: LeadProps) {
  const { shop, country, lang, t, path } = w
  const name = `${shop.name} ${countryName(country, lang)}`, tagline = shop.brand.tagline[lang]
  const told = (banner?.kind === "banners" ? banner.banners : banner ? [banner] : []).flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, name: title.words }] : [] })
  // A banner without a picture shows what its button leads to: that category, or a few from all over the shop. Without categories those are the newest.
  const seen = top.flatMap((c) => { const picture = pictureFor(shop, lang, "category", c.handle, examples.get(c.id)); return picture ? [{ handle: c.handle, picture }] : [] })
  const mixed = seen.length ? seen.map((x) => x.picture) : newest.slice(STARS).flatMap((p) => picturesOf(p, null, shop)[0] ?? [])
  const display = (b: (typeof told)[number]["b"], i: number) => {
    const to = b.button?.to ?? ""
    if (b.picture || !/^\/(products|categories)(\/|$)/.test(to)) return []
    const own = seen.find((x) => to === `/categories/${x.handle}`)
    return own ? [own.picture] : mixed.length < SHOWN ? [] : Array.from({ length: SHOWN }, (_, n) => mixed[(i * SHOWN + n) % mixed.length]!)
  }
  const stars = selling && newest.length > FEW ? newest.slice(0, STARS) : []
  const brands = makers.slice(0, BRANDS)
  const shape = ["lead", top.length > 0 && "kinds-too", stars.length > 0 && "star-too"].filter(Boolean).join(" ")
  return <>
    {told.length > 0 && <h1 className="shopname">{name}</h1>}
    <div className={shape}>
      {top.length > 0 && <nav className="kinds-side" aria-label={t.categories}><ul>
        {top.slice(0, KINDS).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}><Picture picture={pictureFor(shop, lang, "category", c.handle, examples.get(c.id))} alt="" sizes="2rem" />{c.name}<Pending /></Link></li>)}
      </ul></nav>}
      <div className="stage">
        {told.length > 1 ? <Slides label={name} names={told.map((x) => x.name)} turn={{ prev: t.prev, next: t.nextPage }}>{told.map(({ b }, i) => <Stand key={i} pictures={display(b, i)}><Banner w={w} banner={b} first={i === 0} sizes={WIDE} /></Stand>)}</Slides>
          : told[0] ? <Stand pictures={display(told[0].b, 0)}><Banner w={w} banner={told[0].b} first sizes={WIDE} /></Stand>
          : <div className="hello"><h1>{name}</h1>{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>}
      </div>
      {stars.length > 0 && <section className="star" aria-labelledby="star"><h2 id="star">{t.newest}</h2><Products list={stars} {...selling!} /></section>}
    </div>
    {brands.length > FEW && <nav aria-label={t.brand}><ul className="makers">{brands.map((b) => { const own = brandHandle(b.value), mark = own && pictureFor(shop, lang, "brand", own); return <li key={b.value}>
      <Link rel={own ? undefined : "nofollow"} prefetch={false} href={own ? `${path}/brands/${own}` : `${path}/products${writeQuery({ page: 1, brands: [b.value], inStock: false, specs: {} })}`}>{mark ? <><Picture picture={mark} alt="" sizes="8rem" /><span className="unseen">{b.value}</span></> : b.value}<Pending /></Link></li> })}</ul></nav>}
  </>
}

/** A banner, with products standing on its floor when it has no picture of its own. */
function Stand({ pictures, children }: { pictures: Shown[]; children: ReactNode }) {
  return <div className={pictures.length ? "stand shows" : "stand"}>{children}{pictures.length > 0 && <div className="floor" aria-hidden>{pictures.map((x) => <Picture key={x.src} picture={x} alt="" sizes="(min-width: 900px) 16rem, 40vw" />)}</div>}</div>
}

/** Categories with a picture, because the list beside the opening has their names already. */
export function VoltCategories({ w, top, examples }: CategoriesProps) {
  const { shop, lang, t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><VoltTitle id="kinds">{t.categories}</VoltTitle><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
    <ul className="kindpics">{top.map((c) => {
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
        <Picture picture={pictureFor(shop, lang, "category", c.handle, examples.get(c.id))} alt="" sizes="(min-width: 640px) 10rem, 45vw" /><span>{c.name}</span><Pending />
      </Link></li>
    })}</ul>
  </section>
}

/** The first categories in one place, a tab for each with two rows of products. Then a row for each of the next ones, and between them the lower prices, or else one category large. */
export function VoltShelves({ rows, selling }: ShelvesProps) {
  // A shop whose products are in no category yet can still have lower prices.
  if (!rows.length) return <Suspense><OffersOr selling={selling} /></Suspense>
  const words = designText(selling.w.lang).byCategory
  return <>
    <Suspense fallback={<section className="section"><header><VoltTitle>{words}</VoltTitle></header><WaitingRail /></section>}><Filled rows={rows.slice(0, TABS)} words={words} selling={selling} /></Suspense>
    {rows.slice(TABS).map((r, i) => i === FEATURE ? <Suspense key={r.href}><OffersOr row={r} selling={selling} /></Suspense>
      : <Shelf key={r.href} row={{ ...r, products: async () => (await r.products()).slice(0, ROW) }} selling={selling} Heading={VoltTitle} />)}
  </>
}
/** What costs less now, the largest drop first. A day stands beside it only when that is the last one for all of them. Without enough of them it is `row`, large. */
async function OffersOr({ row, selling }: { row?: Row; selling: Selling }) {
  const { w, currency } = selling, { shop, lang, t, path } = w, words = designText(lang)
  const m = await market(shop, w.country)
  const found = m && await listing(shop, m.region, { filters: { sale: true, inStock: true }, sort: "newest", limit: LOOKED, offset: 0 }).catch(() => null)
  const all = (found?.products ?? []).flatMap((p) => { const best = p.variants.flatMap((v) => { const s = sale(v); return s ? [{ ...s, v }] : [] }).sort((a, b) => b.off - a.off)[0]; return best ? [{ p, ...best }] : [] }).sort((a, b) => b.off - a.off)
  const [first, ...rest] = all.slice(0, OFFERS + 1)
  if (!m || !first || all.length < LEAST) return row ? <Feature row={row} selling={selling} /> : null
  const { name, href, picture } = brief(w, m.region, first.p), ends = all.map((x) => kindOf(x.v, lang).saleEnds), day = ends[0]
  const until = day && ends.every((d) => d?.getTime() === day.getTime()) && <time dateTime={day.toISOString()}>{day.toLocaleDateString(lang === "en" ? "en-GB" : lang, { day: "numeric", month: "long", timeZone: "UTC" })}</time>
  return <section className="section feature offers" aria-labelledby="offers">
    <header><div><VoltTitle id="offers">{words.offers}</VoltTitle><p>{until ? <>{words.until} {until}</> : words.offersMore}</p></div>
      <Link href={`${path}/products${writeQuery({ page: 1, brands: [], inStock: false, sale: true, specs: {} })}`} prefetch={false}>{t.seeAll}<span className="unseen">: {words.offers}</span><Pending /></Link></header>
    <Link href={href} prefetch={false}><span><strong>{name}</strong>
      <span><s className="was"><span className="unseen">{t.priceBefore}: </span>{money(first.was, currency, lang)}</s> <span className="price">{money(first.v.calculated_price!.calculated_amount, currency, lang)}</span></span></span>
      {picture && <Picture picture={picture} alt="" sizes="(min-width: 1200px) 45rem, 100vw" />}{first.off > 0 && <span className="off">−{first.off}%</span>}<Pending /></Link>
    <Products list={rest.map((x) => x.p)} {...selling} />
  </section>
}
async function Feature({ row: { name, href, products }, selling }: { row: Row; selling: Selling }) {
  const list = (await products()).slice(0, ROW), { shop, t } = selling.w
  const picture = list.map((p) => picturesOf(p, null, shop)[0]).find(Boolean)
  return list.length < 2 ? null : <section className="section feature" aria-label={name}>
    <Link href={href} prefetch={false}><span><strong>{name}</strong><span className="button">{t.seeAll}</span></span>{picture && <Picture picture={picture} alt="" sizes="(min-width: 1200px) 45rem, 100vw" />}<Pending /></Link>
    <Products list={list} {...selling} />
  </section>
}
async function Filled({ rows, words, selling }: ShelvesProps & { words: string }) {
  const all = (await Promise.all(rows.map(async (r) => ({ ...r, list: (await r.products()).slice(0, 2 * ROW) })))).filter((r) => r.list.length > 1)
  if (!all.length) return null
  return <section className="section tabbed" aria-labelledby="by-kind">
    <header><VoltTitle id="by-kind">{words}</VoltTitle></header>
    <Tabs label={words} tabs={all.map(({ name, href }) => ({ name, href }))}>{all.map((r) => <Products key={r.href} list={r.list} rail {...selling} />)}</Tabs>
  </section>
}
