import Link from "next/link"
import type { ReactNode } from "react"
import type { FrameFacts } from "@/commerce/frame"
import { Brand, Icon, Pending } from "@/components"
import { BasketCount, BasketTotal } from "@/components/basket-count"
import { KeptCount } from "@/components/catalogue/keep"
import { PayNames } from "@/components/catalogue/pay-marks"
import { ShopLinks, ShopNotice } from "@/components/content"
import { Email } from "@/components/email"
import { Account, Places, SearchForm } from "@/components/header"
import { Menu } from "@/components/menu"
import { Deeper, type Foot, FootWays, type Way, WayBar, WayLink } from "@/components/ways"
import { hasNeighbours } from "@/lib/neighbours"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { contentText } from "@/text/content"
import { designText } from "@/text/designs"
import { frame } from "../contract"
import { Find, Kinds } from "./live"
import settings from "./settings"

type Props = { facts: FrameFacts }
const LINKS = 5, LISTED = 7

const ToSaved = ({ facts: { w: { shop, t }, to, counted }, top }: Props & { top?: boolean }) =>
  <Link className={top ? "desk" : undefined} href={to.saved} prefetch={false}><Icon name="heart" /><span className="name">{t.saved}</span><KeptCount shop={shop.id} list="saved" words={counted.words} /><Pending /></Link>
const ToBasket = ({ facts: { w: { t }, to, counted }, top }: Props & { top?: boolean }) =>
  <Link href={to.basket} prefetch={false}><Icon name="basket" />{top ? <BasketTotal url={counted.url} name={t.basket} /> : <span className="name">{t.basket}</span>}<BasketCount {...counted} /><Pending /></Link>

/** Only a picture staff gave the category: the menu is on every page, so it asks the catalogue nothing. */
function Named({ w, way }: { w: FrameFacts["w"]; way: Way }) {
  const picture = way.handle && pictureFor(w.shop, w.lang, "category", way.handle)
  return <span className="named">{picture && <Picture picture={picture} alt="" sizes="2.25rem" />}<span>{way.name}</span></span>
}

/** Categories on the left, the shop's name in the middle, search and basket on the right. Menu and search open without scripts. */
function BloomHeader({ facts }: Props) {
  const { w, categories, nav, to } = facts, { shop, t } = w, opener = nav.called(categories.length ? t.allCategories : t.mainMenu)
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        {!nav.bar && shop.content.menu.length > 0 && <ul className="links"><ShopLinks w={w} from="menu" /></ul>}
        <Places w={w} />
      </div></div>
      <div className="bar"><div className="wrap">
        <nav aria-label={t.mainMenu}>
          <button type="button" className={nav.bar || categories.length > LINKS ? undefined : "small"} popoverTarget="menu" aria-label={opener}><Icon name="menu" /></button>
          <button type="button" className="small" popoverTarget="find" aria-label={t.go}><Icon name="search" /></button>
          {nav.bar ? <WayBar w={w} ways={nav.bar} within /> : <Kinds links={categories.slice(0, LINKS).map((c) => ({ name: c.name, href: facts.toCategory(c) }))} />}
        </nav>
        <Brand shop={shop} href={to.home} />
        <div className="mine">
          <Account w={w} className="desk who" />
          <button type="button" className="desk" popoverTarget="find"><Icon name="search" />{t.go}</button>
          <ToSaved facts={facts} top />
          <ToBasket facts={facts} top />
        </div>
      </div></div>
    </header>
    <Find>
      <SearchForm w={w} ready />
      <button type="button" className="shut" popoverTarget="find" popoverTargetAction="hide" aria-label={t.close}><Icon name="close" /></button>
    </Find>
    <Menu label={opener}>
      <div className="sheethead"><strong>{opener}</strong><button type="button" popoverTarget="menu" popoverTargetAction="hide"><Icon name="close" />{t.close}</button></div>
      <button type="button" className="seek" popoverTarget="find">{t.search}<Icon name="search" /></button>
      {nav.side.map((s) => <ul key={s.on ?? "all"} data-on={s.on}>
        {s.ways.map((c) => <li key={c.id}>{c.children.length === 0 ? <WayLink way={c}><Named w={w} way={c} /></WayLink>
          : <details><summary><Named w={w} way={c} /><Icon name="next" /></summary><ul>
            {c.href && <li><WayLink way={c}>{t.seeAll}<span className="unseen">: {c.name}</span></WayLink></li>}
            {c.children.map((x) => <li key={x.id}><WayLink way={x} /><Deeper way={x} /></li>)}
          </ul></details>}</li>)}
        {s.links && <ShopLinks w={w} from="menu" />}
        {!s.own && <><li><Link href={to.quickOrder} prefetch={false}>{t.quickOrder}</Link></li><li><Link href={to.compare} prefetch={false}>{t.compare}</Link></li></>}
      </ul>)}
      <Places w={w} />
    </Menu>
  </>
}

/** The menu at the thumb, on phones only. */
function BloomDock({ facts }: Props) {
  const { w, w: { t }, to } = facts
  return <nav className="dock" aria-label={t.mainMenu}>
    {!to.account && <Link href={to.home} prefetch={false}><Icon name="home" />{t.home}<Pending /></Link>}
    <Link href={to.products} prefetch={false}><Icon name="grid" />{t.products}<Pending /></Link>
    <ToSaved facts={facts} />
    <ToBasket facts={facts} />
    <Account w={w} />
  </nav>
}

/** A dark panel: who the shop is, its links, and how to reach it. On a phone the lists fold; each heading holds a tick box, so they do without scripts. */
function BloomFooter({ facts }: Props) {
  const { w, categories, nav: { foot }, to, contact, country, follow, tagline } = facts, { shop, lang, t } = w, spot = facts.visit("short")
  const List = ({ name, on, children }: { name: string; on?: Foot["on"]; children: ReactNode }) => <div className="folds" data-on={on}><h2><label>{name}<input type="checkbox" className="unseen" /><Icon name="next" /></label></h2><ul>{children}</ul></div>
  return <footer className="foot"><div className="wrap">
    <div className="inner">
      <div className="who"><Brand shop={shop} href={to.home} />{tagline && <p>{tagline}</p>}
        <PayNames w={w} className="pays" />
        {spot && <div className="comeby"><h2>{t.visitUs}</h2><p>{spot.address}</p>
          <ul>{spot.hours.map((h) => <li key={h.days}>{h.days}: <span>{h.time}</span></li>)}{spot.closed && <li>{spot.closed}: {t.closed}</li>}</ul>
          <p><a href={spot.map} rel="noopener" target="_blank">{t.directions}</a></p></div>}</div>
      <div className="lists">
        {foot ? foot.map((f) => <List key={f.id} name={f.title ?? contentText(lang).information} on={f.on}><FootWays ways={f.ways} /></List>) : <>{categories.length > 0 && <List name={t.categories}>{categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={facts.toCategory(c)} prefetch={false}>{c.name}</Link></li>)}</List>}
        <List name={t.products}>{[[to.products, t.allProducts], [to.quickOrder, t.quickOrder], [to.saved, t.saved], [to.compare, t.compare]].map(([href, name]) => <li key={href}><Link href={href!} prefetch={false}>{name}</Link></li>)}</List>
        {(shop.content.footer.length > 0 || shop.support || hasNeighbours(w)) && <List name={contentText(lang).information}><ShopLinks w={w} from="footer" /></List>}</>}
      </div>
      <div className="talk">
        {contact && <><h2>{t.contact}</h2><ul>
          {contact.phone && <li><a href={contact.phone.href}>{contact.phone.text}</a></li>}
          {contact.email && <li><Email to={contact.email} /></li>}
        </ul>{contact.whatsapp && <p><a className="button" href={contact.whatsapp.href}>WhatsApp</a></p>}</>}
        {follow.length > 0 && <div className="others"><h2>{designText(lang).follow}</h2><ul>{follow.map(({ name, href }) => <li key={href}><a href={href} rel="noopener">{name}</a></li>)}</ul></div>}
        <p><a href={country.change}>{t.shopIn} {country.name}. {t.changeCountry}</a></p>
      </div>
    </div>
    <p className="last">© {new Date().getFullYear()} {shop.name}</p>
  </div></footer>
}

export default frame({ settings, Header: BloomHeader, Footer: BloomFooter, Dock: BloomDock })
