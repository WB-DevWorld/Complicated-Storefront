import Link from "next/link"
import { Suspense } from "react"
import { countryName, languagesFor } from "@/lib/countries"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { designText } from "@/text/designs"
import { Brand, Icon, Pending } from ".."
import { BasketCount } from "../basket-count"
import { Products, WaitingRail } from "../catalogue/product-card"
import type { Branch } from "../catalogue/tree"
import { Banner, FooterLinks, said, ShopLinks, ShopNotice } from "../content"
import { Account, CategoryMenu, SearchForm } from "../header"
import type { CategoriesProps, LeadProps, ShelvesProps } from "./home"
import { Slides } from "./slides"
import { Tabs } from "./tabs"

/** "Market": a large store with many departments. Square, close together, everything in reach from a bar in the shop's colour. */
type Where = ReturnType<typeof place>
const SHELVES = 5, SIDES = 2, FEW = 4, LISTED = 8

export function MarketHeader({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w
  const { phone, whatsapp } = shop.brand
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        <Brand shop={shop} href={path} />
        <div className="places">
          <a href={shop.publicPath || "/"}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{countryName(country, lang)}</a>
          {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} lang={l} href={`${shop.publicPath}/${country}/${l}`}>{new Intl.DisplayNames([l], { type: "language" }).of(l)}</a>)}
        </div>
        <div className="places calls">
          {phone && <a href={`tel:${phone}`}>{phone}</a>}
          {whatsapp && <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a>}
          <Account w={w} />
        </div>
      </div></div>
      <div className="finder"><div className="wrap">
        {categories.length > 0 && <button type="button" className="all" popoverTarget="menu"><Icon name="menu" /><span>{t.allCategories}</span></button>}
        <nav className="desk quicklinks" aria-label={t.mainMenu}><ul>
          {shop.content.menu.length > 0 ? <ShopLinks w={w} from="menu" />
            : categories.slice(0, SHELVES).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link></li>)}
        </ul></nav>
        <SearchForm w={w} />
        <Link className="desk ring" href={`${path}/compare`} prefetch={false} aria-label={t.compare}><Icon name="compare" /><Pending /></Link>
        <Link className="desk ring" href={`${path}/saved`} prefetch={false} aria-label={t.saved}><Icon name="heart" /><Pending /></Link>
        <Link className="desk ring" href={`${path}/basket`} prefetch={false}><Icon name="basket" /><span className="unseen">{t.basket}</span><BasketCount url={`${path}/basket/count`} words={t.items} /><Pending /></Link>
      </div></div>
    </header>
    <CategoryMenu w={w} categories={categories} />
  </>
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
  const shown = small.length ? [] : top.filter((c) => { const p = examples.get(c.id); return p && picturesOf(p, null, shop).length > 0 }).slice(0, SIDES)
  const star = newest.find((p) => picturesOf(p, null, shop).length)
  const wide = "(min-width: 900px) 55rem, 100vw"
  return <div className="opening">
    {told.length > 0 && <h1 className="unseen">{name}</h1>}
    <div className="large">
      {large.length > 1 ? <Slides label={name} names={large.map((x) => x.name)}>{large.map(({ b }, i) => <Banner key={i} w={w} banner={b} first={i === 0} sizes={wide} />)}</Slides>
        : large[0] ? <Banner w={w} banner={large[0].b} first sizes={wide} />
        : <div className="hello"><div><h1>{name}</h1>{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>
          {star && <Link className="show" href={`${path}/products/${encodeURIComponent(star.handle)}`} prefetch={false} aria-label={star.title}><Picture picture={picturesOf(star, null, shop)[0]} alt="" sizes="(min-width: 900px) 28rem, 60vw" priority /><Pending /></Link>}</div>}
    </div>
    {small.length > 0 && <div className="sides">{small.map(({ b }, i) => <Banner key={i} w={w} banner={b} sizes="(min-width: 900px) 28rem, 100vw" />)}</div>}
    {shown.length > 0 && <div className="sides">{shown.map((c) => <Link className="side" key={c.id} href={`${path}/categories/${c.handle}`} prefetch={false}>
      <span><strong>{c.name}</strong><span>{designText(lang).products(counts.get(c.id) ?? 0)}</span></span><Picture picture={picturesOf(examples.get(c.id)!, null, shop)[0]} alt="" sizes="14rem" /><Pending />
    </Link>)}</div>}
  </div>
}

/** Categories as round pictures, with how much there is in each. */
export function MarketCategories({ w, top, examples, counts }: CategoriesProps) {
  const { shop, lang, t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}<Pending /></Link></header>
    <ul className="circles">{top.map((c) => {
      const p = examples.get(c.id), n = counts.get(c.id)
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
        <Picture picture={p && picturesOf(p, null, shop)[0]} alt="" sizes="7rem" /><strong>{c.name}</strong>{n !== undefined && <span className="soft">{designText(lang).products(n)}</span>}<Pending />
      </Link></li>
    })}</ul>
  </section>
}

/** The first categories in one place: their names on the left, a few products of the chosen one on the right. */
export function MarketShelves({ rows, selling }: ShelvesProps) {
  const words = designText(selling.w.lang).byCategory
  return <Suspense fallback={<section className="section"><header><h2>{words}</h2></header><WaitingRail /></section>}><Filled rows={rows} words={words} selling={selling} /></Suspense>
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
  const words = designText(lang), reach = Boolean(phone || whatsapp)
  const pays = [...new Set(shop.payments.map((p) => p.label[lang]))]
  return <footer className="foot">
    {reach && <div className="askus"><div className="wrap">
      <div><h2>{words.help}</h2><p>{words.helpMore}</p></div>
      <div className="row">{whatsapp && <a className="button" href={`https://wa.me/${whatsapp}`}>WhatsApp</a>}{phone && <a className="button" href={`tel:${phone}`}>{phone}</a>}</div>
    </div></div>}
    <div className="wrap columns">
      <div><Brand shop={shop} href={path} />{tagline[lang] && <p>{tagline[lang]}</p>}
        <p><a href={shop.publicPath || "/"}>{t.shopIn} {countryName(country, lang)}. {t.changeCountry}</a></p>
        <p><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></p></div>
      {categories.length > 0 && <div className="twice"><h2>{t.categories}</h2><ul>
        {categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link></li>)}
      </ul></div>}
      <FooterLinks w={w} />
      {(reach || email) && <div><h2>{t.contact}</h2><ul>
        {phone && <li><a href={`tel:${phone}`}>{phone}</a></li>}
        {whatsapp && <li><a href={`https://wa.me/${whatsapp}`}>WhatsApp</a></li>}
        {email && <li><a href={`mailto:${email}`}>{email}</a></li>}
      </ul></div>}
    </div>
    <div className="last"><div className="wrap"><p>© {new Date().getFullYear()} {shop.name}</p>{pays.length > 0 && <ul>{pays.map((p) => <li key={p}>{p}</li>)}</ul>}</div></div>
  </footer>
}
