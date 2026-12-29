import Link from "next/link"
import type { ReactNode } from "react"
import { countryName, listOfCountries } from "@/lib/countries"
import { hasNeighbours } from "@/lib/neighbours"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { contentText } from "@/text/content"
import { Brand, Icon, Pending } from ".."
import { PayNames } from "@/components/catalogue/pay-marks"
import { BasketCount, BasketTotal } from "../basket-count"
import { KeptCount } from "../catalogue/keep"
import type { Branch } from "../catalogue/tree"
import { ShopLinks, ShopNotice } from "../content"
import { Account, Places, SearchForm } from "../header"
import { Menu } from "../menu"
import { Find, Kinds } from "./bloom-live"
import { Email } from "../email"
import { Deeper, type Foot, FootWays, navOf, type Way, WayBar, WayLink } from "../ways"

type Where = ReturnType<typeof place>
const LINKS = 5, LISTED = 7

const ToSaved = ({ w: { shop, t, path }, top }: { w: Where; top?: boolean }) =>
  <Link className={top ? "desk" : undefined} href={`${path}/saved`} prefetch={false}><Icon name="heart" /><span className="name">{t.saved}</span><KeptCount shop={shop.id} list="saved" words={[t.countOne, t.countMany]} /><Pending /></Link>
const ToBasket = ({ w: { t, path }, top }: { w: Where; top?: boolean }) =>
  <Link href={`${path}/basket`} prefetch={false}><Icon name="basket" />{top ? <BasketTotal url={`${path}/basket/count`} name={t.basket} /> : <span className="name">{t.basket}</span>}<BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>

/** Only a picture staff gave the category: the menu is on every page, so it asks the catalogue nothing. */
function Named({ w, way }: { w: Where; way: Way }) {
  const picture = way.handle && pictureFor(w.shop, w.lang, "category", way.handle)
  return <span className="named">{picture && <Picture picture={picture} alt="" sizes="2.25rem" />}<span>{way.name}</span></span>
}

/** Categories on the left, the shop's name in the middle, search and basket on the right. Menu and search open without scripts. */
export function BloomHeader({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, t, path } = w, nav = navOf(w, categories)
  const to = (c: Branch) => ({ name: c.name, href: `${path}/categories/${c.handle}` })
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
          <button type="button" className={nav.bar || categories.length > LINKS ? undefined : "small"} popoverTarget="menu" aria-label={nav.called(categories.length ? t.allCategories : t.mainMenu)}><Icon name="menu" /></button>
          <button type="button" className="small" popoverTarget="find" aria-label={t.go}><Icon name="search" /></button>
          {nav.bar ? <WayBar w={w} ways={nav.bar} within /> : <Kinds links={categories.slice(0, LINKS).map(to)} />}
        </nav>
        <Brand shop={shop} href={path} />
        <div className="mine">
          <Account w={w} className="desk who" />
          <button type="button" className="desk" popoverTarget="find"><Icon name="search" />{t.go}</button>
          <ToSaved w={w} top />
          <ToBasket w={w} top />
        </div>
      </div></div>
    </header>
    <Find>
      <SearchForm w={w} ready />
      <button type="button" className="shut" popoverTarget="find" popoverTargetAction="hide" aria-label={t.close}><Icon name="close" /></button>
    </Find>
    <Menu label={nav.called(categories.length ? t.allCategories : t.mainMenu)}>
      <div className="sheethead"><strong>{nav.called(categories.length ? t.allCategories : t.mainMenu)}</strong><button type="button" popoverTarget="menu" popoverTargetAction="hide"><Icon name="close" />{t.close}</button></div>
      <button type="button" className="seek" popoverTarget="find">{t.search}<Icon name="search" /></button>
      {nav.side.map((s) => <ul key={s.on ?? "all"} data-on={s.on}>
        {s.ways.map((c) => <li key={c.id}>{c.children.length === 0 ? <WayLink way={c}><Named w={w} way={c} /></WayLink>
          : <details><summary><Named w={w} way={c} /><Icon name="next" /></summary><ul>
            {c.href && <li><WayLink way={c}>{t.seeAll}<span className="unseen">: {c.name}</span></WayLink></li>}
            {c.children.map((x) => <li key={x.id}><WayLink way={x} /><Deeper way={x} /></li>)}
          </ul></details>}</li>)}
        {s.links && <ShopLinks w={w} from="menu" />}
        {!s.own && <><li><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></li><li><Link href={`${path}/compare`} prefetch={false}>{t.compare}</Link></li></>}
      </ul>)}
      <Places w={w} />
    </Menu>
  </>
}

/** The menu at the thumb, on phones only. */
export function BloomDock({ w }: { w: Where }) {
  const { shop, t, path } = w
  return <nav className="dock" aria-label={t.mainMenu}>
    {!shop.signIn && <Link href={path} prefetch={false}><Icon name="home" />{t.home}<Pending /></Link>}
    <Link href={`${path}/products`} prefetch={false}><Icon name="grid" />{t.products}<Pending /></Link>
    <ToSaved w={w} />
    <ToBasket w={w} />
    <Account w={w} />
  </nav>
}

/** A dark panel: who the shop is, its links, and how to reach it. On a phone the lists fold; each heading holds a tick box, so they do without scripts. */
export function BloomFooter({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w, { foot } = navOf(w, categories)
  const { phone, whatsapp, email, tagline } = shop.brand
  const List = ({ name, on, children }: { name: string; on?: Foot["on"]; children: ReactNode }) => <div className="folds" data-on={on}><h2><label>{name}<input type="checkbox" className="unseen" /><Icon name="next" /></label></h2><ul>{children}</ul></div>
  return <footer className="foot"><div className="wrap">
    <div className="inner">
      <div className="who"><Brand shop={shop} href={path} />{tagline[lang] && <p>{tagline[lang]}</p>}
        <PayNames w={w} className="pays" /></div>
      <div className="lists">
        {foot ? foot.map((f) => <List key={f.id} name={f.title ?? contentText(lang).information} on={f.on}><FootWays ways={f.ways} /></List>) : <>{categories.length > 0 && <List name={t.categories}>{categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link></li>)}</List>}
        <List name={t.products}>{[["/products", t.allProducts], ["/quick-order", t.quickOrder], ["/saved", t.saved], ["/compare", t.compare]].map(([to, name]) => <li key={to}><Link href={path + to} prefetch={false}>{name}</Link></li>)}</List>
        {(shop.content.footer.length > 0 || shop.support || hasNeighbours(w)) && <List name={contentText(lang).information}><ShopLinks w={w} from="footer" /></List>}</>}
      </div>
      <div className="talk">
        {(phone || whatsapp || email) && <><h2>{t.contact}</h2><ul>
          {phone && <li><a href={`tel:${phone}`}>{phone}</a></li>}
          {email && <li><Email to={email} /></li>}
        </ul>{whatsapp && <p><a className="button" href={`https://wa.me/${whatsapp}`}>WhatsApp</a></p>}</>}
        <p><a href={listOfCountries(shop)}>{t.shopIn} {countryName(country, lang)}. {t.changeCountry}</a></p>
      </div>
    </div>
    <p className="last">© {new Date().getFullYear()} {shop.name}</p>
  </div></footer>
}
