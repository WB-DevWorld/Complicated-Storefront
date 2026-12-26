import Link from "next/link"
import { Brand, Icon, Pending } from "@/components"
import { BasketCount } from "@/components/basket-count"
import { KeptCount } from "@/components/catalogue/keep"
import { Email } from "@/components/email"
import type { Branch } from "@/components/catalogue/tree"
import { FooterLinks, ShopLinks, ShopNotice } from "@/components/content"
import { SearchForm } from "@/components/header"
import { Fold, Menu } from "@/components/menu"
import { countryName, languagesFor, listOfCountries } from "@/lib/countries"
import type { place } from "@/lib/page"
import { PayMarks } from "@/components/catalogue/pay-marks"
import { placeOf } from "@/lib/signals"
import { Mark, markOfLink } from "./marks"
import { Deeper, FootColumns, navOf, WayBar, WayLink } from "@/components/ways"
import { atlasText } from "./text"

/** "Atlas": white cards with thin lines, one strong bar in the shop's colour, and every fact beside the thing it is about. */
type Where = ReturnType<typeof place>
type Props = { w: Where; categories: Branch[] }
const UNDER = 6, LISTED = 7

function Mine({ w: { shop, t, path }, className }: { w: Where; className?: string }) {
  return <>
    <Link className={className} href={`${path}/saved`} prefetch={false}><Icon name="heart" /><span>{t.saved}</span><KeptCount shop={shop.id} list="saved" words={[t.countOne, t.countMany]} /><Pending /></Link>
    <Link className={className} href={`${path}/basket`} prefetch={false}><Mark name="cart" /><span>{t.basket}</span><BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
  </>
}
/** A plain link: the account page may go on to another site to sign in. The same for everybody, so a page can be kept for all. */
function Person({ w: { shop, lang, t, path }, className }: { w: Where; className?: string }) {
  return shop.signIn ? <a className={className} href={`${path}/account`}><Icon name="person" /><span>{t.account}<small>{atlasText(lang).signInOr}</small></span></a> : null
}
function Country({ w: { shop, country, lang, t }, short }: { w: Where; /** Only the country's two letters in sight, where a line is full. */ short?: boolean }) {
  return <>
    <a href={listOfCountries(shop)}><Mark name="globe" /><span className="unseen">{t.changeCountry}: </span>{short ? <><span aria-hidden title={countryName(country, lang)}>{country.toUpperCase()}</span><span className="unseen">{countryName(country, lang)}</span></> : countryName(country, lang)}</a>
    {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} lang={l} href={`${shop.publicPath}/${country}/${l}`}>{new Intl.DisplayNames([l], { type: "language" }).of(l)}</a>)}
  </>
}
export function AtlasHeader({ w, categories }: Props) {
  const { shop, lang, t, path } = w, { phone, whatsapp } = shop.brand, words = atlasText(lang), spot = placeOf(w), nav = navOf(w, categories)
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap">
        <button type="button" className="plain" popoverTarget="menu" aria-label={t.mainMenu}><Icon name="menu" /></button>
        <Brand shop={shop} href={path} />
        <div className="places"><Country w={w} /></div>
      </div></div>
      <div className="finder">
        <div className="wrap">
          <div className="desk"><Brand shop={shop} href={path} /></div>
          <SearchForm w={{ ...w, t: { ...t, searchHint: words.searchHint } }} />
          <Person w={w} className="desk mine" />
          <Mine w={w} className="desk mine counted" />
        </div>
        <div className="bar"><div className="wrap">
          <button type="button" className="all" popoverTarget="menu"><Mark name="dots" />{categories.length ? words.allCategories : words.every}<Icon name="next" /></button>
          {nav.bar ? <WayBar w={w} ways={nav.bar} drawn={(to) => <Mark name={markOfLink(to)} />} /> : <nav aria-label={t.mainMenu}><ul>
            <li><Link href={`${path}/products`} prefetch={false}><Mark name="box" />{t.products}<Pending /></Link></li>
            <ShopLinks w={w} from="menu" mark={(to) => <Mark name={markOfLink(to)} />} />
          </ul></nav>}
          <div className="calls">
            {phone && <a href={`tel:${phone.replace(/\s/g, "")}`}><Mark name="phone" />{phone}</a>}
            {whatsapp && <a href={`https://wa.me/${whatsapp}`} rel="noopener"><Mark name="whatsapp" />WhatsApp</a>}
            {spot && <a href="#visit"><Icon name="place" />{words.visit}</a>}
            <Country w={w} short={!!spot} />
          </div>
        </div></div>
      </div>
    </header>
    <AtlasMenu w={w} categories={categories} />
  </>
}
/** On a computer every department with what is in it, side by side. On a phone a drawer whose departments fold. */
function AtlasMenu({ w, categories }: Props) {
  const { t, path } = w, { side, opens } = navOf(w, categories)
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
      <li><Link href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></li>
      <li><Link href={`${path}/brands`} prefetch={false}>{t.brands}</Link></li>
      <li><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></li>
      <li><Link href={`${path}/compare`} prefetch={false}>{t.compare}</Link></li>
      {side.some((s) => s.links) && <ShopLinks w={w} from="menu" />}
    </ul>}
    <div className="places"><Country w={w} /></div>
  </Menu>
}
export function AtlasDock({ w }: { w: Where }) {
  const { shop, t, path } = w
  return <nav className="dock" aria-label={t.mainMenu}>
    <Link href={path} prefetch={false}><Icon name="home" />{t.home}<Pending /></Link>
    <Link href={`${path}/categories`} prefetch={false}><Icon name="grid" />{t.categories}<Pending /></Link>
    <Mine w={w} />
    {shop.signIn && <a href={`${path}/account`}><Icon name="person" />{t.account}</a>}
  </nav>
}

/** The ways to reach the shop, each with its own circle. Nothing for a way the shop doesn't have. */
export function Reach({ w }: { w: Where }) {
  const { phone, whatsapp, email } = w.shop.brand, words = atlasText(w.lang)
  return <ul className="reach">
    {phone && <li><span className="dot"><Icon name="help" /></span><a href={`tel:${phone.replace(/\s/g, "")}`}><small>{words.call}</small>{phone}</a></li>}
    {whatsapp && <li><span className="dot"><Mark name="chat" /></span><a href={`https://wa.me/${whatsapp}`} rel="noopener"><small>WhatsApp</small>+{whatsapp}</a></li>}
    {email && <li><span className="dot"><Mark name="mail" /></span><div><small>{words.write}</small><Email to={email} /></div></li>}
  </ul>
}
export function AtlasFooter({ w, categories }: Props) {
  const { shop, country, lang, t, path } = w, { phone, whatsapp, email, tagline } = shop.brand
  const { foot } = navOf(w, categories), words = atlasText(lang), spot = placeOf(w, "short")
  return <footer className="foot">
    {(phone || whatsapp || email) && <div className="askus"><div className="wrap"><div><h2>{words.ask}</h2><p>{words.askMore}</p></div><Reach w={w} /></div></div>}
    <div className="wrap parts">
      <div className="about"><Brand shop={shop} href={path} />{tagline[lang] && <p>{tagline[lang]}</p>}
        <p className="where"><Mark name="globe" /><span>{t.shopIn} {countryName(country, lang)}<br /><a href={listOfCountries(shop)}>{t.changeCountry}</a></span></p></div>
      {foot ? <FootColumns foot={foot} /> : <>{categories.length > 0 && <div><h2>{words.shop}</h2><ul>
        {categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link></li>)}
        <li><Link href={`${path}/categories`} prefetch={false}>{t.allCategories}</Link></li>
      </ul></div>}
      <div><h2>{words.yours}</h2><ul>
        {shop.signIn && <li><a href={`${path}/account`}>{t.yourAccount}</a></li>}
        <li><Link href={`${path}/basket`} prefetch={false}>{t.basket}</Link></li>
        <li><Link href={`${path}/saved`} prefetch={false}>{t.saved}</Link></li>
        <li><Link href={`${path}/compare`} prefetch={false}>{t.compare}</Link></li>
        <li><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></li>
      </ul></div>
      <FooterLinks w={w} /></>}
      {spot && <div id="visit"><h2>{words.visitUs}</h2><p>{spot.address}</p>
        <ul>{spot.hours.map((h) => <li key={h.days}>{h.days}: <span className="hour">{h.time}</span></li>)}{spot.closed && <li>{words.closedOn} {spot.closed}</li>}</ul>
        <p><a className="way" href={spot.map} rel="noopener" target="_blank">{words.getThere}</a></p></div>}
    </div>
    <div className="last"><div className="wrap"><p>© {new Date().getFullYear()} {shop.name}</p><PayMarks w={w} label={words.payments} /></div></div>
  </footer>
}
