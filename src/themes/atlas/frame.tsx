import Link from "next/link"
import type { FrameFacts } from "@/commerce/frame"
import { Brand, Icon, Pending } from "@/components"
import { BasketCount } from "@/components/basket-count"
import { KeptCount } from "@/components/catalogue/keep"
import { PayMarks } from "@/components/catalogue/pay-marks"
import { FooterLinks, ShopLinks, ShopNotice } from "@/components/content"
import { Email } from "@/components/email"
import { SearchForm } from "@/components/header"
import { Fold, Menu } from "@/components/menu"
import { Deeper, FootColumns, WayBar, WayLink } from "@/components/ways"
import type { place } from "@/lib/page"
import { frame } from "../contract"
import { Mark, markOfLink } from "./marks"
import settings from "./settings"
import { atlasText } from "./text"

/** "Atlas": white cards with thin lines, one strong bar in the shop's colour, and every fact beside the thing it is about. */
type Props = { facts: FrameFacts }
const UNDER = 6, LISTED = 7

function Mine({ facts: { w: { shop, t }, to, counted }, className }: Props & { className?: string }) {
  return <>
    <Link className={className} href={to.saved} prefetch={false}><Icon name="heart" /><span>{t.saved}</span><KeptCount shop={shop.id} list="saved" words={counted.words} /><Pending /></Link>
    <Link className={className} href={to.basket} prefetch={false}><Mark name="cart" /><span>{t.basket}</span><BasketCount {...counted} /><Pending /></Link>
  </>
}
/** A plain link: the account page may go on to another site to sign in. The same for everybody, so a page can be kept for all. */
function Person({ facts: { w: { lang, t }, to }, className }: Props & { className?: string }) {
  return to.account ? <a className={className} href={to.account}><Icon name="person" /><span>{t.account}<small>{atlasText(lang).signInOr}</small></span></a> : null
}
function Country({ facts: { w: { country, t }, country: { name, change, languages } }, short }: Props & { /** Only the country's two letters in sight, where a line is full. */ short?: boolean }) {
  return <>
    <a href={change}><Mark name="globe" /><span className="unseen">{t.changeCountry}: </span>{short ? <><span aria-hidden title={name}>{country.toUpperCase()}</span><span className="unseen">{name}</span></> : name}</a>
    {languages.map((l) => <a key={l.code} hrefLang={l.code} lang={l.code} href={l.href}>{l.name}</a>)}
  </>
}
function AtlasHeader({ facts }: Props) {
  const { w, categories, nav, to, contact } = facts, { shop, lang, t } = w, words = atlasText(lang), spot = facts.visit()
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        <button type="button" className="plain" popoverTarget="menu" aria-label={t.mainMenu}><Icon name="menu" /></button>
        <Brand shop={shop} href={to.home} />
        <div className="places"><Country facts={facts} /></div>
      </div></div>
      <div className="finder">
        <div className="wrap">
          <div className="desk"><Brand shop={shop} href={to.home} /></div>
          <SearchForm w={{ ...w, t: { ...t, searchHint: words.searchHint } }} />
          <Person facts={facts} className="desk mine" />
          <Mine facts={facts} className="desk mine counted" />
        </div>
        <div className="bar"><div className="wrap">
          <button type="button" className="all" popoverTarget="menu"><Mark name="dots" />{categories.length ? words.allCategories : words.every}<Icon name="next" /></button>
          {nav.bar ? <WayBar w={w} ways={nav.bar} drawn={(where) => <Mark name={markOfLink(where)} />} /> : <nav aria-label={t.mainMenu}><ul>
            <li><Link href={to.products} prefetch={false}><Mark name="box" />{t.products}<Pending /></Link></li>
            <ShopLinks w={w} from="menu" mark={(where) => <Mark name={markOfLink(where)} />} />
          </ul></nav>}
          <div className="calls">
            {contact?.phone && <a href={contact.phone.href}><Mark name="phone" />{contact.phone.text}</a>}
            {contact?.whatsapp && <a href={contact.whatsapp.href} rel="noopener"><Mark name="whatsapp" />WhatsApp</a>}
            {spot && <a href="#visit"><Icon name="place" />{words.visit}</a>}
            <Country facts={facts} short={!!spot} />
          </div>
        </div></div>
      </div>
    </header>
    <AtlasMenu facts={facts} />
  </>
}
/** On a computer every department with what is in it, side by side. On a phone a drawer whose departments fold. */
function AtlasMenu({ facts }: Props) {
  const { w, categories, nav: { side, opens }, to } = facts, { t } = w
  return <Menu label={t.mainMenu} hover>
    <div className="sheethead"><strong>{categories.length && !side.some((s) => s.own) ? t.allCategories : t.mainMenu}</strong><button type="button" className="plain" popoverTarget="menu" popoverTargetAction="hide"><Icon name="close" />{t.close}</button></div>
    {opens && side.map((s) => <ul key={s.on ?? "all"} className="depts" data-on={s.on}>{s.ways.map((c) => <li key={c.id}>
      <WayLink way={c} />
      {c.children.length > 0 && <><Fold label={`${t.seeAll}: ${c.name}`} /><ul>
        {(c.own ? c.children : c.children.slice(0, UNDER)).map((x) => <li key={x.id}><WayLink way={x} /><Deeper way={x} /></li>)}
        {!c.own && c.children.length > UNDER && <li><WayLink way={c}>{t.seeAll}<span className="unseen">: {c.name}</span></WayLink></li>}
      </ul></>}
    </li>)}</ul>)}
    {!side.every((s) => s.own) && <ul className="rest">
      <li><Link href={to.products} prefetch={false}>{t.allProducts}</Link></li>
      <li><Link href={to.brands} prefetch={false}>{t.brands}</Link></li>
      <li><Link href={to.quickOrder} prefetch={false}>{t.quickOrder}</Link></li>
      <li><Link href={to.compare} prefetch={false}>{t.compare}</Link></li>
      {side.some((s) => s.links) && <ShopLinks w={w} from="menu" />}
    </ul>}
    <div className="places"><Country facts={facts} /></div>
  </Menu>
}
function AtlasDock({ facts }: Props) {
  const { w: { t }, to } = facts
  return <nav className="dock" aria-label={t.mainMenu}>
    <Link href={to.home} prefetch={false}><Icon name="home" />{t.home}<Pending /></Link>
    <Link href={to.categories} prefetch={false}><Icon name="grid" />{t.categories}<Pending /></Link>
    <Mine facts={facts} />
    {to.account && <a href={to.account}><Icon name="person" />{t.account}</a>}
  </nav>
}

/** The ways to reach the shop, each with its own circle. Nothing for a way the shop doesn't have. */
export function Reach({ w }: { w: ReturnType<typeof place> }) {
  const { phone, whatsapp, email } = w.shop.brand, words = atlasText(w.lang)
  return <ul className="reach">
    {phone && <li><span className="dot"><Icon name="help" /></span><a href={`tel:${phone.replace(/\s/g, "")}`}><small>{words.call}</small>{phone}</a></li>}
    {whatsapp && <li><span className="dot"><Mark name="chat" /></span><a href={`https://wa.me/${whatsapp}`} rel="noopener"><small>WhatsApp</small>+{whatsapp}</a></li>}
    {email && <li><span className="dot"><Mark name="mail" /></span><div><small>{words.write}</small><Email to={email} /></div></li>}
  </ul>
}
function AtlasFooter({ facts }: Props) {
  const { w, categories, nav: { foot }, to, contact, country, tagline } = facts, { shop, lang, t } = w, words = atlasText(lang), spot = facts.visit("short")
  return <footer className="foot">
    {contact && <div className="askus"><div className="wrap"><div><h2>{words.ask}</h2><p>{words.askMore}</p></div><Reach w={w} /></div></div>}
    <div className="wrap parts">
      <div className="about"><Brand shop={shop} href={to.home} />{tagline && <p>{tagline}</p>}
        <p className="where"><Mark name="globe" /><span>{t.shopIn} {country.name}<br /><a href={country.change}>{t.changeCountry}</a></span></p></div>
      {foot ? <FootColumns foot={foot} /> : <>{categories.length > 0 && <div><h2>{words.shop}</h2><ul>
        {categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={facts.toCategory(c)} prefetch={false}>{c.name}</Link></li>)}
        <li><Link href={to.categories} prefetch={false}>{t.allCategories}</Link></li>
      </ul></div>}
      <div><h2>{words.yours}</h2><ul>
        {to.account && <li><a href={to.account}>{t.yourAccount}</a></li>}
        <li><Link href={to.basket} prefetch={false}>{t.basket}</Link></li>
        <li><Link href={to.saved} prefetch={false}>{t.saved}</Link></li>
        <li><Link href={to.compare} prefetch={false}>{t.compare}</Link></li>
        <li><Link href={to.quickOrder} prefetch={false}>{t.quickOrder}</Link></li>
      </ul></div>
      <FooterLinks w={w} /></>}
      {spot && <div id="visit"><h2>{words.visitUs}</h2><p>{spot.address}</p>
        <ul>{spot.hours.map((h) => <li key={h.days}>{h.days}: <span className="hour">{h.time}</span></li>)}{spot.closed && <li>{words.closedOn} {spot.closed}</li>}</ul>
        <p><a className="way" href={spot.map} rel="noopener" target="_blank">{words.getThere}</a></p></div>}
    </div>
    <div className="last"><div className="wrap"><p>© {new Date().getFullYear()} {shop.name}</p><PayMarks w={w} label={words.payments} /></div></div>
  </footer>
}

export default frame({ settings, Header: AtlasHeader, Footer: AtlasFooter, Dock: AtlasDock })
