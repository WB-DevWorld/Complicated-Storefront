import Link from "next/link"
import { countryName, languagesFor, listOfCountries } from "@/lib/countries"
import type { place } from "@/lib/page"
import { Brand, Icon, Pending } from "."
import { BasketCount } from "./basket-count"
import { KeptCount } from "./catalogue/keep"
import type { Branch } from "./catalogue/tree"
import { FooterLinks, ShopLinks, ShopNotice } from "./content"
import { Finder } from "./finder"
import { Menu } from "./menu"
import { Email } from "./email"
import { Deeper, FootColumns, navOf, WayBar, WayLink } from "./ways"

type Where = ReturnType<typeof place>
const SHELVES = 7

export function Header({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, t, path } = w, nav = navOf(w, categories)
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        <Brand shop={shop} href={path} />
        <Places w={w} />
      </div></div>
      <div className="finder"><div className="wrap">
        <div className="desk"><Brand shop={shop} href={path} /></div>
        <SearchForm w={w} />
        <Account w={w} className="desk tobasket" />
        <Link className="desk tobasket" href={`${path}/saved`} prefetch={false}><Icon name="heart" />{t.saved}<Pending /></Link>
        <Link className="desk tobasket" href={`${path}/basket`} prefetch={false}><Icon name="basket" />{t.basket}<BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
      </div></div>
      {nav.bar ? <div className="shelves"><div className="wrap ownbar">{nav.opens && <button type="button" popoverTarget="menu"><Icon name="menu" />{t.allCategories}</button>}<WayBar w={w} ways={nav.bar} /></div></div>
      : categories.length > 0 && <nav className="shelves" aria-label={t.mainMenu}><div className="wrap">
        <button type="button" popoverTarget="menu"><Icon name="menu" />{t.allCategories}</button>
        {categories.slice(0, SHELVES).map((c) => <Link key={c.id} href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link>)}
      </div></nav>}
    </header>
    <CategoryMenu w={w} categories={categories} />
  </>
}

/** How to reach the shop, and which country and language this is. */
export function Places({ w: { shop, country, lang, t } }: { w: Where }) {
  const { phone, whatsapp } = shop.brand
  return <>
    <div className="places calls">
      {phone && <a href={`tel:${phone}`}>{phone}</a>}
      {whatsapp && <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a>}
    </div>
    <div className="places">
      <a href={listOfCountries(shop)}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{countryName(country, lang)}</a>
      {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} lang={l} href={`${shop.publicPath}/${country}/${l}`}>{new Intl.DisplayNames([l], { type: "language" }).of(l)}</a>)}
    </div>
  </>
}
/** Everything the shop sells, by kind. A button with popoverTarget="menu" opens it. */
export function CategoryMenu({ w, categories }: { w: Where; categories: Branch[] }) {
  const { t, path } = w, nav = navOf(w, categories)
  return nav.opens && <Menu label={t.allCategories}>{nav.side.map((s) => <ul key={s.on ?? "all"} data-on={s.on}>{s.ways.map((c) => <li key={c.id}>
    <WayLink way={c} />
    {c.children.length > 0 && <ul>{c.children.map((x) => <li key={x.id}><WayLink way={x} /><Deeper way={x} /></li>)}</ul>}
  </li>)}{!s.own && <li><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></li>}{s.links && <ShopLinks w={w} from="menu" />}</ul>)}</Menu>
}

/**
 * The same for everybody: it never says who is signed in, so that pages can be kept for all.
 * A plain link, because the account page may go on to another site to sign in.
 */
export function Account({ w, className }: { w: Where; className?: string }) {
  return w.shop.signIn ? <a className={className} href={`${w.path}/account`}><Icon name="person" />{w.t.account}</a> : null
}

/** The search box, with products while somebody types. `ready` is for one that people open: they type at once. */
export function SearchForm({ w: { t, path }, ready }: { w: Where; ready?: boolean }) {
  return <Finder action={`${path}/search`} words={{ search: t.search, searchHint: t.searchHint, go: t.go, categories: t.categories, allResults: t.allResults, suggestions: t.suggestions }} ready={ready} />
}

/** The menu at the thumb, on phones only. The product page puts its buying controls in its place. */
export function Dock({ w }: { w: Where }) {
  const { shop, t, path } = w
  return <nav className="dock" aria-label={t.mainMenu}>
    <Link href={path} prefetch={false}><Icon name="home" />{t.home}<Pending /></Link>
    <Link href={`${path}/categories`} prefetch={false}><Icon name="grid" />{t.categories}<Pending /></Link>
    <Link href={`${path}/saved`} prefetch={false}><Icon name="heart" />{t.saved}<KeptCount shop={shop.id} list="saved" words={[t.countOne, t.countMany]} /><Pending /></Link>
    <Link href={`${path}/basket`} prefetch={false}><Icon name="basket" />{t.basket}<BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
    <Account w={w} />
  </nav>
}

export function Footer({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w, { foot } = navOf(w, categories)
  const { phone, whatsapp, email, tagline } = shop.brand
  return <footer className="foot"><div className="wrap">
    <div><h2>{shop.name}</h2>{tagline[lang] && <p>{tagline[lang]}</p>}
      <p><a href={listOfCountries(shop)}>{t.shopIn} {countryName(country, lang)}. {t.changeCountry}</a></p>
      <p><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></p></div>
    {foot ? <FootColumns foot={foot} /> : categories.length > 0 && <div><h2>{t.categories}</h2><ul>
      {categories.slice(0, 8).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link></li>)}
    </ul></div>}
    {!foot && <FooterLinks w={w} />}
    {(phone || whatsapp || email) && <div><h2>{t.contact}</h2><ul>
      {phone && <li><a href={`tel:${phone}`}>{phone}</a></li>}
      {whatsapp && <li><a href={`https://wa.me/${whatsapp}`}>WhatsApp</a></li>}
      {email && <li><Email to={email} /></li>}
    </ul></div>}
  </div></footer>
}
