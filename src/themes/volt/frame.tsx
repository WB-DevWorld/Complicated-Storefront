import Link from "next/link"
import type { FrameFacts } from "@/commerce/frame"
import { Brand, Icon, Pending } from "@/components"
import { BasketCount } from "@/components/basket-count"
import { KeptCount } from "@/components/catalogue/keep"
import { PayNames } from "@/components/catalogue/pay-marks"
import { Hours } from "@/components/catalogue/signals"
import { ShopLinks, ShopNotice } from "@/components/content"
import { Email } from "@/components/email"
import { SearchForm } from "@/components/header"
import { OpenNow } from "@/components/open-now"
import { FootWays, Named, WayBar, WayLink } from "@/components/ways"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { contentText } from "@/text/content"
import { designText } from "@/text/designs"
import { frame } from "../contract"
import { Fold, Menu } from "./live"
import settings from "./settings"

/** "Volt": a grey header with everything at hand, a wide menu that opens under the mouse, and a footer that folds on a phone. */
type Props = { facts: FrameFacts }
/** So many of a category's own are listed under it in the menu, and so many categories in the footer. */
const UNDER = 8, LINKS = 6

/** Beside the name in the top line: the country and the other languages. */
function Places({ facts: { w: { t }, country: { name, change, languages } } }: Props) {
  return <>
    <a href={change}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{name}</a>
    {languages.map((l) => <a key={l.code} hrefLang={l.code} lang={l.code} href={l.href}>{l.name}</a>)}
  </>
}
/** A plain link: the account page may go on to another site to sign in. */
function Person({ facts: { w: { t }, to }, className }: Props & { className?: string }) {
  return to.account ? <a className={className} href={to.account}><Icon name="person" />{t.account}</a> : null
}
/** On a phone one line with the menu, the name and the search, which opens the menu too. On a computer a thin line, and under it the one that stays. */
function VoltHeader({ facts }: Props) {
  const { w, nav, to, contact, counted, openHours } = facts, { shop, lang, t } = w, words = designText(lang)
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        <button type="button" className="open" popoverTarget="menu" aria-label={t.mainMenu}><Icon name="menu" /></button>
        <Brand shop={shop} href={to.home} />
        <div className="places calls">
          {contact?.phone && <a href={contact.phone.href}>{contact.phone.text}</a>}
          {contact?.whatsapp && <a href={contact.whatsapp.href}>WhatsApp</a>}
          {openHours && <OpenNow terms={openHours} words={{ until: words.openUntil, closed: words.closedNow }} />}
        </div>
        <div className="places wide">
          {nav.bar ? <WayBar w={w} ways={nav.bar} /> : shop.content.menu.length > 0 && <nav aria-label={t.mainMenu}><ul><ShopLinks w={w} from="menu" /></ul></nav>}
          <Places facts={facts} />
        </div>
        <div className="places short"><button type="button" className="open" popoverTarget="menu" aria-label={t.search}><Icon name="search" /></button><Person facts={facts} /></div>
      </div></div>
      <div className="finder"><div className="wrap">
        <Brand shop={shop} href={to.home} />
        {nav.opens && <button type="button" className="all" popoverTarget="menu"><Icon name="grid" />{nav.called(t.categories, "computer")}<Icon name="next" /></button>}
        <SearchForm w={w} />
        <Link className="outline" href={to.quickOrder} prefetch={false}>{t.quickOrder}<Pending /></Link>
        <Person facts={facts} className="round" />
        <Link className="round" href={to.compare} prefetch={false}><Icon name="compare" /><span className="unseen">{t.compare}</span><KeptCount shop={shop.id} list="compare" words={counted.words} /><Pending /></Link>
        <Link className="round" href={to.saved} prefetch={false}><Icon name="heart" /><span className="unseen">{t.saved}</span><KeptCount shop={shop.id} list="saved" words={counted.words} /><Pending /></Link>
        <Link className="round dark" href={to.basket} prefetch={false}><Icon name="basket" /><span className="unseen">{t.basket}</span><BasketCount {...counted} /><Pending /></Link>
      </div></div>
    </header>
    <VoltMenu facts={facts} />
  </>
}

/** The pages every shop has, unless staff have a link to them in the same list. Comparing stands in the menu only. */
function Always({ facts: { w: { shop, t, path } }, from }: Props & { from: "menu" | "footer" }) {
  return [["/products", t.allProducts], ["/quick-order", t.quickOrder], ["/compare", t.compare]].filter(([to]) => (from === "menu" || to !== "/compare") && !shop.content[from].some((l) => l.to === to))
    .map(([to, name]) => <li key={to}><Link href={path + to} prefetch={false}>{name}</Link></li>)
}

/**
 * One menu, two shapes. On a computer the first level stands on the shop's colour, and what is under the
 * chosen one beside it. On a phone it is a drawer: the search, then the categories or the other links.
 */
function VoltMenu({ facts }: Props) {
  const { w, contact, nav: { side, opens, called } } = facts, { shop, lang, t } = w, first = called(t.categories), then = designText(lang).menu
  return <Menu label={t.mainMenu} sides={opens ? [first, first === then ? contentText(lang).others : then] : undefined} close={t.close} search={<SearchForm w={w} />}>
    {opens && side.map((s) => <ul key={s.on ?? "all"} className="first" data-on={s.on}>{s.ways.map((c) => { const own = c.handle && pictureFor(shop, lang, "category", c.handle); return <li key={c.id}>
      <WayLink way={c}>{own && <Picture picture={own} alt="" sizes="2rem" />}<span><Named way={c} /></span>{c.children.length > 0 && <Icon name="next" />}</WayLink>
      <div className="below">
        <WayLink className="title" way={c} />
        {c.children.length > 0 && <ul>{c.children.map((x) => <li key={x.id}><WayLink way={x} />
          {x.children.length > 0 && <ul>{(x.own ? x.children : x.children.slice(0, UNDER)).map((y) => <li key={y.id}><WayLink way={y} /></li>)}</ul>}
        </li>)}</ul>}
      </div>
    </li> })}</ul>)}
    <div className="second"><ul>
      {!side.every((s) => s.own) && <Always facts={facts} from="menu" />}
      {side.some((s) => s.links) && <ShopLinks w={w} from="menu" />}
      {contact?.phone && <li><a href={contact.phone.href}>{contact.phone.text}</a></li>}
      {contact?.whatsapp && <li><a href={contact.whatsapp.href}>WhatsApp</a></li>}
    </ul><div className="places"><Places facts={facts} /></div></div>
  </Menu>
}

/** At the thumb: the menu, the two lists somebody fills, each with how many are on it, and WhatsApp in a shop that has it. Comparing is in the menu. */
function VoltDock({ facts: { w: { shop, lang, t }, to, contact, counted } }: Props) {
  return <nav className="dock" aria-label={t.mainMenu}>
    <button type="button" popoverTarget="menu"><Icon name="menu" />{designText(lang).menu}</button>
    <Link href={to.saved} prefetch={false}><Icon name="heart" />{t.saved}<KeptCount shop={shop.id} list="saved" words={counted.words} /><Pending /></Link>
    {contact?.whatsapp && <a href={contact.whatsapp.href}><Icon name="whatsapp" />WhatsApp</a>}
    <Link href={to.basket} prefetch={false}><Icon name="basket" />{t.basket}<BasketCount {...counted} /><Pending /></Link>
  </nav>
}

/** The shop on the left with its address and hours, two lists of links, and a card in the shop's colour with the ways to ask. */
function VoltFooter({ facts }: Props) {
  const { w, categories, nav: { foot }, to, contact, country, tagline } = facts, { shop, lang, t } = w, words = designText(lang), spot = facts.visit("short")
  return <footer className="foot">
    <div className="wrap">
      <div className="about"><Brand shop={shop} href={to.home} />{tagline && <p>{tagline}</p>}
        <p><strong>{t.shopIn} {country.name}</strong><br /><a href={country.change}>{t.changeCountry}</a></p>
        {(contact?.phone || contact?.email) && <p><strong>{t.contact}</strong>{contact.phone && <><br /><a href={contact.phone.href}>{contact.phone.text}</a></>}{contact.email && <><br /><Email to={contact.email} /></>}</p>}
        {spot && <div className="visit"><p><strong>{t.visitUs}</strong></p><Hours spot={spot} t={t} /></div>}</div>
      {foot ? foot.map((f) => <Fold key={f.id} name={f.title ?? contentText(lang).information} on={f.on}><ul><FootWays ways={f.ways} /></ul></Fold>) : <>
        <Fold name={contentText(lang).information}><ul><Always facts={facts} from="footer" /><ShopLinks w={w} from="footer" /></ul></Fold>
        {categories.length > 0 && <Fold name={t.categories}><ul>{categories.slice(0, LINKS).map((c) => <li key={c.id}><Link href={facts.toCategory(c)} prefetch={false}>{c.name}</Link></li>)}</ul></Fold>}</>}
      {contact && <div className="askus"><h2>{words.help}</h2><p>{words.helpMore}</p>
        {contact.whatsapp ? <a className="button" href={contact.whatsapp.href}>WhatsApp</a> : contact.phone ? <a className="button" href={contact.phone.href}>{contact.phone.text}</a> : <Email to={contact.email!} className="button" />}</div>}
    </div>
    <div className="last"><div className="wrap"><p>© {new Date().getFullYear()} {shop.name}</p><PayNames w={w} /></div></div>
  </footer>
}

export default frame({ settings, Header: VoltHeader, Footer: VoltFooter, Dock: VoltDock })
