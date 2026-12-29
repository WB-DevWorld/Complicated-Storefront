import Link from "next/link"
import type { FrameFacts } from "@/commerce/frame"
import { Brand, Icon, Pending } from "@/components"
import { BasketCount, BasketTotal } from "@/components/basket-count"
import { KeptCount } from "@/components/catalogue/keep"
import { FooterLinks, ShopLinks, ShopNotice } from "@/components/content"
import { Email } from "@/components/email"
import { SearchForm } from "@/components/header"
import { Menu } from "@/components/menu"
import { Deeper, FootColumns, WayBar, WayLink } from "@/components/ways"
import { frame } from "../contract"
import settings from "./settings"

type Props = { facts: FrameFacts }
/** Beside the button that opens all of them, and in the footer. */
const SHELVES = 3, LISTED = 6

function Places({ facts: { w: { t }, country: { name, change, languages } } }: Props) {
  return <div className="places">
    <a href={change}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{name}</a>
    {languages.map((l) => <a key={l.code} hrefLang={l.code} lang={l.code} href={l.href}>{l.name}</a>)}
  </div>
}

/** One line: the ways in on the left, the name in the middle, and search and the basket on the right. */
function ClayHeader({ facts }: Props) {
  const { w, categories, nav, to, counted } = facts, { shop, t } = w
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top"><div className="wrap">
      <nav className="ways" aria-label={t.mainMenu}>
        <button type="button" popoverTarget="menu"><Icon name="menu" /><span>{nav.called(t.categories)}</span></button>
        {nav.bar ? <WayBar w={w} ways={nav.bar} within /> : categories.slice(0, SHELVES).map((c) => <Link key={c.id} href={facts.toCategory(c)} prefetch={false}>{c.name}<Pending /></Link>)}
      </nav>
      <Brand shop={shop} href={to.home} />
      <div className="tools-top">
        <Places facts={facts} />
        {to.account && <a className="wide" href={to.account}><Icon name="person" /><span>{t.account}</span></a>}
        <button type="button" popoverTarget="find"><Icon name="search" /><span>{t.go}</span></button>
        <Link className="wide kept" href={to.saved} prefetch={false}><Icon name="heart" /><span>{t.saved}</span><KeptCount shop={shop.id} list="saved" words={counted.words} /><Pending /></Link>
        <Link className="wide tobasket" href={to.basket} prefetch={false}><Icon name="basket" /><BasketTotal url={counted.url} name={t.basket} /><BasketCount {...counted} /><Pending /></Link>
      </div>
    </div></header>
    <div id="find" className="find" popover="auto"><div className="wrap">
      <SearchForm w={w} ready />
      <button type="button" className="quiet" popoverTarget="find" popoverTargetAction="hide" aria-label={t.close}><Icon name="close" /></button>
    </div></div>
    <Menu label={nav.called(t.allCategories)}>
      <SearchForm w={w} />
      {nav.side.map((s) => <ul key={s.on ?? "all"} data-on={s.on}>
        {!s.own && <li><Link href={to.products} prefetch={false}>{t.allProducts}</Link></li>}
        {s.ways.map((c) => <li key={c.id}>
          <WayLink way={c} />
          {c.children.length > 0 && <ul>{c.children.map((x) => <li key={x.id}><WayLink way={x} /><Deeper way={x} /></li>)}</ul>}
        </li>)}
        {s.links && <ShopLinks w={w} from="menu" />}
        {!s.own && <li><Link href={to.compare} prefetch={false}>{t.compare}</Link></li>}
      </ul>)}
      <Places facts={facts} />
    </Menu>
  </>
}

/** At the thumb on a phone. The menu holds the way home and everything else. */
function ClayDock({ facts: { w: { shop, t }, to, counted, atThumb } }: Props) {
  return <nav className="dock" aria-label={t.mainMenu}>
    <button type="button" popoverTarget="menu"><Icon name="menu" />{atThumb}</button>
    <Link href={to.saved} prefetch={false}><Icon name="heart" />{t.saved}<KeptCount shop={shop.id} list="saved" words={counted.words} /><Pending /></Link>
    <Link href={to.basket} prefetch={false}><Icon name="basket" />{t.basket}<BasketCount {...counted} /><Pending /></Link>
  </nav>
}

/** Ruled columns, whose titles are for screen readers, and a last line. */
function ClayFooter({ facts }: Props) {
  const { w, categories, nav: { foot }, to, contact, follow, country, tagline } = facts, { shop, t } = w, spot = facts.visit()
  return <footer className="foot">
    <div className="wrap columns">
      <div><Brand shop={shop} href={to.home} />{tagline && <p>{tagline}</p>}
        <p><a href={country.change}>{t.shopIn} {country.name}. {t.changeCountry}</a></p>
        <p><Link href={to.quickOrder} prefetch={false}>{t.quickOrder}</Link></p></div>
      {foot ? <FootColumns foot={foot} /> : categories.length > 0 && <div><h2>{t.categories}</h2><ul>
        {categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={facts.toCategory(c)} prefetch={false}>{c.name}</Link></li>)}
      </ul></div>}
      {!foot && <FooterLinks w={w} />}
      {(contact || spot || follow.length > 0) && <div><h2>{t.contact}</h2><ul>
        {contact?.phone && <li><a href={contact.phone.href}>{contact.phone.text}</a></li>}
        {contact?.whatsapp && <li><a href={contact.whatsapp.href}>WhatsApp</a></li>}
        {contact?.email && <li><Email to={contact.email} /></li>}
        {spot && <li><a href={spot.map} rel="noopener">{spot.address}</a></li>}
        {follow.map(({ name, href }) => <li key={href}><a href={href} rel="noopener">{name}</a></li>)}
      </ul></div>}
    </div>
    <div className="last"><div className="wrap"><p>© {new Date().getFullYear()} {shop.name}</p></div></div>
  </footer>
}

export default frame({ settings, Header: ClayHeader, Footer: ClayFooter, Dock: ClayDock })
