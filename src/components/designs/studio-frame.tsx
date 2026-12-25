import Link from "next/link"
import { countryName, languagesFor, listOfCountries } from "@/lib/countries"
import type { place } from "@/lib/page"
import { Brand, Icon, Pending } from ".."
import { BasketCount, BasketTotal } from "../basket-count"
import type { Branch } from "../catalogue/tree"
import { FooterLinks, ShopLinks, ShopNotice } from "../content"
import { Account, SearchForm } from "../header"
import { Menu } from "../menu"
import { Drops } from "./drops"
import { Tabs } from "./tabs"
import { Email } from "../email"

/** The top and the bottom of every page in the studio design, and its menu, which slides in from the side. */
type Where = ReturnType<typeof place>
const SHELVES = 8, LISTED = 10

function Places({ w: { shop, country, lang, t } }: { w: Where }) {
  return <>
    <a href={listOfCountries(shop)}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{countryName(country, lang)}</a>
    {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} lang={l} href={`${shop.publicPath}/${country}/${l}`}>{new Intl.DisplayNames([l], { type: "language" }).of(l)}</a>)}
  </>
}

export function StudioHeader({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, t, path } = w
  const { phone, whatsapp } = shop.brand
  const to = (c: Branch) => `${path}/categories/${c.handle}`
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        <div className="places"><Places w={w} />{shop.content.menu.length > 0 && <ul><ShopLinks w={w} from="menu" /></ul>}</div>
        <div className="places calls">
          {phone && <a href={`tel:${phone}`}>{phone}</a>}
          {whatsapp && <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a>}
        </div>
      </div></div>
      <div className="finder"><div className="wrap">
        <button type="button" className="open" popoverTarget="menu" aria-label={t.mainMenu}><Icon name="menu" /></button>
        <Brand shop={shop} href={path} />
        <SearchForm w={w} />
        <Link className="desk ring" href={`${path}/compare`} prefetch={false} aria-label={t.compare}><Icon name="compare" /><Pending /></Link>
        <Link className="desk ring" href={`${path}/saved`} prefetch={false} aria-label={t.saved}><Icon name="heart" /><Pending /></Link>
        <Account w={w} className="desk ring wide" />
        <Link className="ring wide bagged" href={`${path}/basket`} prefetch={false}><Icon name="basket" /><BasketTotal url={`${path}/basket/count`} name={t.basket} /><BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
      </div></div>
      {categories.length > 0 && <nav className="shelves" aria-label={t.categories}><div className="wrap">
        <button type="button" popoverTarget="menu"><Icon name="grid" />{t.allCategories}</button>
        <Drops>{categories.slice(0, SHELVES).map((c) => <li key={c.id}><Link href={to(c)} prefetch={false}>{c.name}<Pending /></Link>
          {c.children.length > 0 && <ul>{c.children.map((x) => <li key={x.id}><Link href={to(x)} prefetch={false}>{x.name}</Link></li>)}</ul>}</li>)}</Drops>
        <Link className="pill" href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}<Pending /></Link>
      </div></nav>}
    </header>
    <Drawer w={w} categories={categories} />
  </>
}

function Drawer({ w, categories }: { w: Where; categories: Branch[] }) {
  const { t, path } = w
  const kinds = <ul className="rows">{categories.map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link>
    {c.children.length > 0 && <details><summary aria-label={`${t.categories}: ${c.name}`}><Icon name="next" /></summary>
      <ul>{c.children.map((x) => <li key={x.id}><Link href={`${path}/categories/${x.handle}`} prefetch={false}>{x.name}</Link></li>)}</ul></details>}</li>)}</ul>
  const rest = <ul className="rows">
    <li><Link href={path} prefetch={false}>{t.home}</Link></li><li><Link href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></li>
    <ShopLinks w={w} from="menu" />
    <li><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></li>
    <li><Link href={`${path}/saved`} prefetch={false}><Icon name="heart" />{t.saved}</Link></li><li><Link href={`${path}/compare`} prefetch={false}><Icon name="compare" />{t.compare}</Link></li>
    {w.shop.signIn && <li><Account w={w} /></li>}
    <li className="places"><Places w={w} /></li>
  </ul>
  return <Menu label={t.mainMenu}>
    <div className="drawerhead"><SearchForm w={w} /><button type="button" className="shut" popoverTarget="menu" popoverTargetAction="hide" aria-label={t.close}><Icon name="close" /></button></div>
    {categories.length > 0 ? <Tabs label={t.mainMenu} tabs={[{ name: t.categories, href: `${path}/categories` }, { name: t.menu, href: path }]}>{[kinds, rest]}</Tabs> : rest}
  </Menu>
}

export function StudioFooter({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w
  const { phone, whatsapp, email, tagline } = shop.brand
  const pays = [...new Set(shop.payments.flatMap((p) => p.label[lang] ?? []))]
  return <footer className="foot">
    <div className="wrap crest"><Brand shop={shop} href={path} />{tagline[lang] && <p>{tagline[lang]}</p>}</div>
    <div className="wrap columns">
      <FooterLinks w={w} />
      {categories.length > 0 && <div className="twice"><h2>{t.categories}</h2><ul>
        {categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link></li>)}
      </ul></div>}
      <div><h2>{t.contact}</h2><ul>
        {phone && <li><a href={`tel:${phone}`}>{phone}</a></li>}
        {whatsapp && <li><a href={`https://wa.me/${whatsapp}`}>WhatsApp</a></li>}
        {email && <li><Email to={email} /></li>}
        <li><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></li>
        <li><a href={listOfCountries(shop)}>{t.shopIn} {countryName(country, lang)}. {t.changeCountry}</a></li>
      </ul></div>
    </div>
    <div className="last"><div className="wrap"><p>© {new Date().getFullYear()} {shop.name}</p>{pays.length > 0 && <ul>{pays.map((p) => <li key={p}>{p}</li>)}</ul>}</div></div>
  </footer>
}
