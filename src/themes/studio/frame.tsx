import Link from "next/link"
import type { FrameFacts } from "@/commerce/frame"
import { Brand, Icon, Pending } from "@/components"
import { BasketCount, BasketTotal } from "@/components/basket-count"
import { KeptCount } from "@/components/catalogue/keep"
import { PayNames } from "@/components/catalogue/pay-marks"
import { FooterLinks, ShopLinks, ShopNotice } from "@/components/content"
import { Email } from "@/components/email"
import { SearchForm } from "@/components/header"
import { Menu } from "@/components/menu"
import { Tabs } from "@/components/tabs"
import { Deeper, FootColumns, WayBar, WayLink } from "@/components/ways"
import { contentText } from "@/text/content"
import { frame } from "../contract"
import { Drops } from "./drops"
import settings from "./settings"

/** The top and the bottom of every page in the theme "studio", its menu, which slides in from the side, and the bar at the thumb. */
type Props = { facts: FrameFacts }
const SHELVES = 8, LISTED = 10

function Places({ facts: { w: { t }, country: { name, change, languages } } }: Props) {
  return <>
    <a href={change}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{name}</a>
    {languages.map((l) => <a key={l.code} hrefLang={l.code} lang={l.code} href={l.href}>{l.name}</a>)}
  </>
}
/** A plain link: the account page may go on to another site to sign in. The same for everybody, so a page can be kept for all. */
const Person = ({ facts: { w: { t }, to }, className }: Props & { className?: string }) => to.account && <a className={className} href={to.account}><Icon name="person" />{t.account}</a>

function StudioHeader({ facts }: Props) {
  const { w, categories, nav, to, toCategory, counted, contact } = facts, { shop, t } = w
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        <div className="places"><Places facts={facts} />{!nav.bar && shop.content.menu.length > 0 && <ul><ShopLinks w={w} from="menu" /></ul>}</div>
        <div className="places calls">
          {contact?.phone && <a href={contact.phone.href}>{contact.phone.text}</a>}
          {contact?.whatsapp && <a href={contact.whatsapp.href}>WhatsApp</a>}
        </div>
      </div></div>
      <div className="finder"><div className="wrap">
        <button type="button" className="open" popoverTarget="menu" aria-label={t.mainMenu}><Icon name="menu" /></button>
        <Brand shop={shop} href={to.home} />
        <SearchForm w={w} />
        <Link className="desk ring" href={to.compare} prefetch={false} aria-label={t.compare}><Icon name="compare" /><Pending /></Link>
        <Link className="desk ring" href={to.saved} prefetch={false} aria-label={t.saved}><Icon name="heart" /><Pending /></Link>
        <Person facts={facts} className="desk ring wide" />
        <Link className="ring wide bagged" href={to.basket} prefetch={false}><Icon name="basket" /><BasketTotal url={counted.url} name={t.basket} /><BasketCount {...counted} /><Pending /></Link>
      </div></div>
      {(nav.bar || categories.length > 0) && <nav className="shelves" aria-label={nav.bar ? t.mainMenu : t.categories}><div className="wrap">
        <button type="button" popoverTarget="menu"><Icon name="grid" />{nav.called(categories.length ? t.allCategories : t.mainMenu, "computer")}</button>
        {nav.bar ? <WayBar w={w} ways={nav.bar} within /> : <Drops>{categories.slice(0, SHELVES).map((c) => <li key={c.id}><Link href={toCategory(c)} prefetch={false}>{c.name}<Pending /></Link>
          {c.children.length > 0 && <ul>{c.children.map((x) => <li key={x.id}><Link href={toCategory(x)} prefetch={false}>{x.name}</Link></li>)}</ul>}</li>)}</Drops>}
        <Link className="pill" href={to.quickOrder} prefetch={false}>{t.quickOrder}<Pending /></Link>
      </div></nav>}
    </header>
    <Drawer facts={facts} />
  </>
}

function Drawer({ facts }: Props) {
  const { w, nav: { side, opens, called }, to } = facts, { t } = w, first = called(t.categories)
  const kinds = side.map((s) => <ul key={s.on ?? "all"} className="rows" data-on={s.on}>{s.ways.map((c) => <li key={c.id}><WayLink way={c} />
    {c.children.length > 0 && <details><summary aria-label={`${t.categories}: ${c.name}`}><Icon name="next" /></summary>
      <ul>{c.children.map((x) => <li key={x.id}><WayLink way={x} /><Deeper way={x} /></li>)}</ul></details>}</li>)}</ul>)
  const rest = <ul className="rows">
    <li><Link href={to.home} prefetch={false}>{t.home}</Link></li><li><Link href={to.products} prefetch={false}>{t.allProducts}</Link></li>
    {side.some((s) => s.links) && <ShopLinks w={w} from="menu" />}
    <li><Link href={to.quickOrder} prefetch={false}>{t.quickOrder}</Link></li>
    <li><Link href={to.saved} prefetch={false}><Icon name="heart" />{t.saved}</Link></li><li><Link href={to.compare} prefetch={false}><Icon name="compare" />{t.compare}</Link></li>
    {to.account && <li><Person facts={facts} /></li>}
    <li className="places"><Places facts={facts} /></li>
  </ul>
  return <Menu label={t.mainMenu}>
    <div className="drawerhead"><SearchForm w={w} /><button type="button" className="shut" popoverTarget="menu" popoverTargetAction="hide" aria-label={t.close}><Icon name="close" /></button></div>
    {opens ? <Tabs label={t.mainMenu} tabs={[{ name: first, href: to.categories }, { name: first === t.menu ? contentText(w.lang).others : t.menu, href: to.home }]}>{[kinds, rest]}</Tabs> : rest}
  </Menu>
}

function StudioDock({ facts }: Props) {
  const { w: { shop, t }, to, counted } = facts
  return <nav className="dock" aria-label={t.mainMenu}>
    <Link href={to.home} prefetch={false}><Icon name="home" />{t.home}<Pending /></Link>
    <Link href={to.categories} prefetch={false}><Icon name="grid" />{t.categories}<Pending /></Link>
    <Link href={to.saved} prefetch={false}><Icon name="heart" />{t.saved}<KeptCount shop={shop.id} list="saved" words={counted.words} /><Pending /></Link>
    <Link href={to.basket} prefetch={false}><Icon name="basket" />{t.basket}<BasketCount {...counted} /><Pending /></Link>
    <Person facts={facts} />
  </nav>
}

function StudioFooter({ facts }: Props) {
  const { w, categories, nav: { foot }, to, toCategory, contact, country, tagline } = facts, { shop, t } = w
  return <footer className="foot">
    <div className="wrap crest"><Brand shop={shop} href={to.home} />{tagline && <p>{tagline}</p>}</div>
    <div className="wrap columns">
      {!foot && <FooterLinks w={w} />}
      {foot ? <FootColumns foot={foot} /> : categories.length > 0 && <div className="twice"><h2>{t.categories}</h2><ul>
        {categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={toCategory(c)} prefetch={false}>{c.name}</Link></li>)}
      </ul></div>}
      <div><h2>{t.contact}</h2><ul>
        {contact?.phone && <li><a href={contact.phone.href}>{contact.phone.text}</a></li>}
        {contact?.whatsapp && <li><a href={contact.whatsapp.href}>WhatsApp</a></li>}
        {contact?.email && <li><Email to={contact.email} /></li>}
        <li><Link href={to.quickOrder} prefetch={false}>{t.quickOrder}</Link></li>
        <li><a href={country.change}>{t.shopIn} {country.name}. {t.changeCountry}</a></li>
      </ul></div>
    </div>
    <div className="last"><div className="wrap"><p>© {new Date().getFullYear()} {shop.name}</p><PayNames w={w} /></div></div>
  </footer>
}

export default frame({ settings, Header: StudioHeader, Footer: StudioFooter, Dock: StudioDock })
