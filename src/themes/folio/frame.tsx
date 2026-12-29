import Link from "next/link"
import { Fragment, type ReactNode, Suspense } from "react"
import type { FrameFacts } from "@/commerce/frame"
import { homeFacts } from "@/commerce/home"
import { Brand, Icon, Pending } from "@/components"
import { ArticleCards } from "@/components/articles"
import { BasketCount } from "@/components/basket-count"
import { KeptCount } from "@/components/catalogue/keep"
import { PayNames } from "@/components/catalogue/pay-marks"
import { said, ShopLinks, ShopNotice } from "@/components/content"
import { Email } from "@/components/email"
import { SearchForm } from "@/components/header"
import { Menu } from "@/components/menu"
import { Tabs } from "@/components/tabs"
import { Deeper, type Foot, FootWays, type Side, type Way, WayBar, WayLink } from "@/components/ways"
import { articlesOf } from "@/lib/articles"
import { Picture } from "@/media/picture"
import { contentText } from "@/text/content"
import { designText } from "@/text/designs"
import { frame } from "../contract"
import { coverOf, Pick as Picked, PICKED } from "./pick"
import settings, { type FolioSettings } from "./settings"

/** What stands around every page of the bookshop: black on white and square, the categories behind one button, and the newest articles on black above the footer. */
type Props = { facts: FrameFacts; settings: FolioSettings }
const COVERS = 3, LISTED = 7, ARTICLES = 4

/** Whether staff put a link there already, so that it doesn't stand there twice. */
const listed = (w: Props["facts"]["w"], from: "menu" | "footer", to: string) => w.shop.content[from].some((l) => l.to === to)

/** A plain link: the account page may go on to another site to sign in. */
const Person = ({ facts: { w: { t }, to }, className }: { facts: FrameFacts; className?: string }) => to.account && <a className={className} href={to.account}><Icon name="person" />{t.account}</a>

function FolioHeader({ facts, settings }: Props) {
  const { w, categories, nav, to, counted, contact, country } = facts, { shop, t, path } = w
  const places = <>
    <a href={country.change}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{country.name}</a>
    {country.languages.map((l) => <a key={l.code} hrefLang={l.code} lang={l.code} href={l.href}>{l.name}</a>)}
  </>
  const kinds = (ways: Way[]) => <ul className="kindred">{ways.map((c) => <li key={c.id}>
    <WayLink way={c} />
    {c.children.length > 0 && <details><summary><span className="unseen">{t.categories}: {c.name}</span><Icon name="next" /></summary>
      <ul>{c.children.map((x) => <li key={x.id}><WayLink way={x} /><Deeper way={x} /></li>)}</ul></details>}
  </li>)}</ul>
  const way = (to: string, name: string) => !listed(w, "menu", to) && <li><Link href={path + to} prefetch={false}>{name}</Link></li>
  const rest = (links: boolean) => <ul className="ways">
    {way("/products", t.allProducts)}{way("/quick-order", t.quickOrder)}{links && <ShopLinks w={w} from="menu" />}{way("/compare", t.compare)}
  </ul>
  /** The categories and, behind a second tab, the shop's other pages. A menu that staff made for this place stands alone, and without categories all of it is one list. */
  const chart = ({ ways, own, links }: Side) => own ? kinds(ways) : !ways.some((x) => x.handle) ? <>{ways.length > 0 && kinds(ways)}{rest(links)}</> : <Tabs label={t.mainMenu} tabs={[{ name: t.categories, href: to.categories }, { name: t.menu, href: to.home }]}>{[kinds(ways), rest(links)]}</Tabs>
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top" data-names={settings.names}>
      <div className="masthead"><div className="wrap">
        <div className="places calls">
          {contact?.phone && <a href={contact.phone.href}>{contact.phone.text}</a>}
          {contact?.whatsapp && <a href={contact.whatsapp.href}>WhatsApp</a>}
          <Link href={to.quickOrder} prefetch={false}>{t.quickOrder}</Link>
        </div>
        <div className="places">{places}</div>
      </div></div>
      <div className="finder"><div className="wrap">
        <div className="start"><Brand shop={shop} href={to.home} />
          <button type="button" className="all" popoverTarget="menu"><Icon name="menu" /><span>{categories.length > 0 ? t.allCategories : t.menu}</span></button></div>
        <SearchForm w={w} />
        <div className="end">
          <Person facts={facts} className="desk" />
          <Link className="desk" href={to.saved} prefetch={false}>{t.saved}<KeptCount shop={shop.id} list="saved" words={counted.words} /><Pending /></Link>
          <Link className="bag-link" href={to.basket} prefetch={false}><Icon name="basket" /><span className="name">{t.basket}</span><BasketCount {...counted} /><Pending /></Link>
        </div>
      </div>{nav.bar && <div className="wrap ownbar"><WayBar w={w} ways={nav.bar} /></div>}</div>
    </header>
    <Menu label={t.mainMenu}>
      <div className="hand"><SearchForm w={w} /></div>
      <div className="chart" data-deep={nav.side.some((s) => s.ways.some((c) => c.children.length > 0)) || undefined}>
        {nav.side.map((s) => s.on ? <div key={s.on} className="side" data-on={s.on}>{chart(s)}</div> : <Fragment key="all">{chart(s)}</Fragment>)}
        <Suspense><MenuNewest facts={facts} /></Suspense>
      </div>
      <div className="hand places">{places}</div>
    </Menu>
  </>
}

/** In the open menu on a wide screen: a panel with the newest covers, and the products after those with their prices. Nothing while the shop's list can't be read. */
async function MenuNewest({ facts: { w, to } }: Pick<Props, "facts">) {
  const { t } = w
  const found = await (async () => {
    const { selling, newest } = await homeFacts(w), list = (await newest(COVERS + PICKED))?.products
    return selling && list && { selling, list }
  })().catch(() => null)
  const covers = found?.list.flatMap((p) => coverOf(w, p) ?? []).slice(0, COVERS) ?? []
  // A small shop shows its books in the list again rather than an empty one.
  const list = found && found.list.length >= COVERS + PICKED ? found.list.slice(-PICKED) : found?.list.slice(0, PICKED)
  return found && list && list.length > 0 && <div className="arrivals">
    <div className="banner"><div><h2>{t.newest}</h2><Link className="button" href={to.products} prefetch={false}>{t.seeAll}<span className="unseen">: {t.newest}</span></Link></div>
      <div className="covers">{covers.map((picture, i) => <span key={i}><Picture picture={picture} alt="" sizes="9rem" /></span>)}</div></div>
    <ul>{list.map((p) => <Picked key={p.id} p={p} selling={found.selling} />)}</ul>
  </div>
}

function FolioDock({ facts }: Props) {
  const { w: { shop, t }, to, counted } = facts
  return <nav className="dock" aria-label={t.mainMenu}>
    <button type="button" popoverTarget="menu"><Icon name="menu" />{t.menu}</button>
    <Link href={to.basket} prefetch={false}><Icon name="basket" />{t.basket}<BasketCount {...counted} /><Pending /></Link>
    <Link href={to.saved} prefetch={false}><Icon name="heart" />{t.saved}<KeptCount shop={shop.id} list="saved" words={counted.words} /><Pending /></Link>
    {to.account ? <Person facts={facts} /> : <Link href={to.home} prefetch={false}><Icon name="home" />{t.home}<Pending /></Link>}
  </nav>
}

/** The newest articles, on black and right above the footer, on every page. Where a page shows articles of its own, the stylesheet leaves these out. */
function FolioClosing({ facts: { w }, settings }: Props) {
  const list = settings.articles ? articlesOf(w.shop).slice(0, ARTICLES) : [], t = contentText(w.lang)
  const part = w.shop.content.home.find((x) => x.kind === "articles"), title = part && said(w.shop, part.title, w.lang)
  return list.length > 0 && <section className="closing" aria-labelledby="closing"><div className="wrap">
    <header><h2 id="closing" lang={title && title.lang !== w.lang ? title.lang : undefined}>{title?.words ?? t.articles}</h2><Link href={`${w.path}/articles`} prefetch={false}>{w.t.seeAll}<span className="unseen">: {t.articles}</span><Pending /></Link></header>
    <ArticleCards w={w} list={list} level="h3" />
  </div></section>
}

function FolioFooter({ facts }: Props) {
  const { w, categories, nav: { foot }, to, toCategory, country, contact, follow, tagline } = facts, { shop, lang, t } = w
  const Part = ({ name, on, children }: { name: string; on?: Foot["on"]; children: ReactNode }) => <details data-on={on}><summary><h2>{name}</h2><Icon name="next" /></summary><ul>{children}</ul></details>
  return <footer className="foot">
    <div className="wrap cols">
      <div className="about"><p className="motto">{tagline ?? shop.name}</p>
        <p><a className="button" href={country.change}>{t.shopIn} {country.name}. {t.changeCountry}</a></p></div>
      {foot ? foot.map((f) => <Part key={f.id} name={f.title ?? contentText(lang).information} on={f.on}><FootWays ways={f.ways} /></Part>) : <>{categories.length > 0 && <Part name={t.categories}>{categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={toCategory(c)} prefetch={false}>{c.name}</Link></li>)}</Part>}
      <Part name={contentText(lang).information}><ShopLinks w={w} from="footer" />{!listed(w, "footer", "/quick-order") && <li><Link href={to.quickOrder} prefetch={false}>{t.quickOrder}</Link></li>}</Part></>}
      {contact && <Part name={t.contact}>
        {contact.phone && <li><a href={contact.phone.href}>{contact.phone.text}</a></li>}
        {contact.whatsapp && <li><a href={contact.whatsapp.href}>WhatsApp</a></li>}
        {contact.email && <li><Email to={contact.email} /></li>}
      </Part>}
      {follow.length > 0 && <Part name={designText(lang).follow}>{follow.map(({ name, href }) => <li key={href}><a href={href} rel="noopener">{name}</a></li>)}</Part>}
    </div>
    <div className="wrap last"><p>© {new Date().getFullYear()} {shop.name}</p><Brand shop={shop} href={to.home} /><PayNames w={w} /></div>
  </footer>
}

export default frame({ settings, Header: FolioHeader, Footer: FolioFooter, Dock: FolioDock, Closing: FolioClosing })
