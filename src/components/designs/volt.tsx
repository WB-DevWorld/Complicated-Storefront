import Link from "next/link"
import { Suspense } from "react"
import { countryName, languagesFor } from "@/lib/countries"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { designText } from "@/text/designs"
import { Brand, Icon, Pending } from ".."
import { BasketCount } from "../basket-count"
import { Products, type Selling, WaitingRail } from "../catalogue/product-card"
import { writeQuery } from "../catalogue/query"
import type { Branch } from "../catalogue/tree"
import { Banner, said, ShopNotice } from "../content"
import { Account, CategoryMenu, SearchForm } from "../header"
import { type CategoriesProps, type LeadProps, Shelf, type ShelvesProps } from "./home"
import { Slides } from "./slides"
import { Tabs } from "./tabs"

/** "Volt": a shop for machines and electronics. Grey header, rounded panels, and a start with everything at hand. */
type Where = ReturnType<typeof place>
/** TABS categories share one place, and the next ones get a row of ROW products each. ROW fills a wide screen from side to side. */
const KINDS = 8, BRANDS = 7, FEW = 3, TABS = 4, ROW = 6

/** The first word in the shop's colour, as a mark of this design. */
function Title({ children, id }: { children: string; id?: string }) {
  const [first, ...rest] = children.split(" ")
  return <h2 id={id}><span className="spark">{first}</span>{rest.length > 0 && ` ${rest.join(" ")}`}</h2>
}

export function VoltHeader({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w
  const { phone, whatsapp } = shop.brand
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        {categories.length > 0 ? <button type="button" className="open" popoverTarget="menu" aria-label={t.allCategories}><Icon name="menu" /></button> : <span />}
        <Brand shop={shop} href={path} />
        <div className="places calls">
          {phone && <a href={`tel:${phone}`}>{phone}</a>}
          {whatsapp && <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a>}
        </div>
        <div className="places">
          <a href={shop.publicPath || "/"}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span><span className="name">{countryName(country, lang)}</span></a>
          {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} lang={l} href={`${shop.publicPath}/${country}/${l}`}>{new Intl.DisplayNames([l], { type: "language" }).of(l)}</a>)}
        </div>
      </div></div>
      <div className="finder"><div className="wrap">
        <div className="desk"><Brand shop={shop} href={path} /></div>
        {categories.length > 0 && <button type="button" className="desk all" popoverTarget="menu"><Icon name="grid" />{t.categories}</button>}
        <SearchForm w={w} />
        <Account w={w} className="desk round" />
        <Link className="desk round" href={`${path}/saved`} prefetch={false}><Icon name="heart" /><span className="unseen">{t.saved}</span><Pending /></Link>
        <Link className="desk round dark" href={`${path}/basket`} prefetch={false}><Icon name="basket" /><span className="unseen">{t.basket}</span><BasketCount url={`${path}/basket/count`} words={t.items} /><Pending /></Link>
      </div></div>
    </header>
    <CategoryMenu w={w} categories={categories} />
  </>
}

/** The first screen: the kinds of product, the shop's banners or its name, and the newest product. */
export function VoltLead({ w, top, banner, newest, brands: makers, selling }: LeadProps) {
  const { shop, country, lang, t, path } = w
  const name = `${shop.name} ${countryName(country, lang)}`, tagline = shop.brand.tagline[lang]
  const told = (banner?.kind === "banners" ? banner.banners : banner ? [banner] : []).flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, name: title.words }] : [] })
  const star = selling && newest.length > FEW ? newest[0] : undefined
  const brands = makers.slice(0, BRANDS)
  const shape = ["lead", top.length > 0 && "kinds-too", star && "star-too"].filter(Boolean).join(" ")
  return <>
    {told.length > 0 && <h1 className="shopname">{name}</h1>}
    <div className={shape}>
      {top.length > 0 && <nav className="kinds-side" aria-label={t.categories}><ul>
        {top.slice(0, KINDS).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Icon name="next" /><Pending /></Link></li>)}
        {top.length > KINDS && <li><Link href={`${path}/categories`} prefetch={false}>{t.allCategories}<Icon name="next" /><Pending /></Link></li>}
      </ul></nav>}
      <div className="stage">
        {told.length > 1 ? <Slides label={name} names={told.map((x) => x.name)}>{told.map(({ b }, i) => <Banner key={i} w={w} banner={b} first={i === 0} />)}</Slides>
          : told[0] ? <Banner w={w} banner={told[0].b} first />
          : <div className="hello"><h1>{name}</h1>{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>}
      </div>
      {star && <section className="star" aria-labelledby="star"><h2 id="star">{t.newest}</h2><Products list={[star]} {...selling!} /></section>}
    </div>
    {brands.length > FEW && <nav aria-label={t.brand}><ul className="makers">{brands.map((b) => <li key={b.value}>
      <Link rel="nofollow" prefetch={false} href={`${path}/products${writeQuery({ page: 1, brands: [b.value], inStock: false, specs: {} })}`}>{b.value}<Pending /></Link></li>)}</ul></nav>}
  </>
}

/** Categories with a picture, because the list beside the opening has their names already. */
export function VoltCategories({ w, top, examples }: CategoriesProps) {
  const { shop, t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
    <ul className="kindpics">{top.slice(0, KINDS).map((c) => {
      const p = examples.get(c.id)
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
        <Picture picture={p && picturesOf(p, null, shop)[0]} alt="" sizes="(min-width: 640px) 10rem, 45vw" /><span>{c.name}</span><Pending />
      </Link></li>
    })}</ul>
  </section>
}

/** The first categories in one place, a tab for each with two rows of products, and then a row for each of the next ones. */
export function VoltShelves({ rows, selling }: ShelvesProps) {
  const words = designText(selling.w.lang).byCategory
  return <>
    <Suspense fallback={<section className="section"><header><Title>{words}</Title></header><WaitingRail /></section>}><Filled rows={rows.slice(0, TABS)} words={words} selling={selling} /></Suspense>
    {rows.slice(TABS).map((r) => <Shelf key={r.href} row={{ ...r, products: async () => (await r.products()).slice(0, ROW) }} selling={selling} />)}
  </>
}
async function Filled({ rows, words, selling }: ShelvesProps & { words: string }) {
  const all = (await Promise.all(rows.map(async (r) => ({ ...r, list: (await r.products()).slice(0, 2 * ROW) })))).filter((r) => r.list.length > 1)
  if (!all.length) return null
  return <section className="section tabbed" aria-labelledby="by-kind">
    <header><Title id="by-kind">{words}</Title></header>
    <Tabs label={words} tabs={all.map(({ name, href }) => ({ name, href }))}>{all.map((r) => <Products key={r.href} list={r.list} rail {...selling} />)}</Tabs>
  </section>
}
