import Link from "next/link"
import { articleTail } from "@/lib/articles"
import { countryName, languagesFor, listOfCountries } from "@/lib/countries"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import { contentText } from "@/text/content"
import { clayText } from "@/themes/clay/text"
import { Brand, Icon, Pending } from ".."
import { type ArticleCards, Day, wordsOf } from "../articles"
import { BasketCount, BasketTotal } from "../basket-count"
import { KeptCount } from "../catalogue/keep"
import { Subs } from "../catalogue/near"
import { type Branch, menuCategories, trail, tree } from "../catalogue/tree"
import { Banner, FooterLinks, OwnPicture, said, ShopLinks, ShopNotice } from "../content"
import { SearchForm } from "../header"
import { Menu } from "../menu"
import type { CategoriesProps, CategoryTopProps, LeadProps } from "./home"
import { Slides } from "./slides"
import { Email } from "../email"
import { calledAtThumb, Deeper, FootColumns, navOf, WayBar, WayLink } from "../ways"

type Where = ReturnType<typeof place>
/** Beside the button that opens all of them. */
const SHELVES = 3, LISTED = 6

/** One line: the ways in on the left, the name in the middle, and search and the basket on the right. */
export function ClayHeader({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w, nav = navOf(w, categories)
  const places = <>
    <a href={listOfCountries(shop)}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{countryName(country, lang)}</a>
    {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} lang={l} href={`${shop.publicPath}/${country}/${l}`}>{new Intl.DisplayNames([l], { type: "language" }).of(l)}</a>)}
  </>
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top"><div className="wrap">
      <nav className="ways" aria-label={t.mainMenu}>
        <button type="button" popoverTarget="menu"><Icon name="menu" /><span>{nav.called(t.categories)}</span></button>
        {nav.bar ? <WayBar w={w} ways={nav.bar} within /> : categories.slice(0, SHELVES).map((c) => <Link key={c.id} href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link>)}
      </nav>
      <Brand shop={shop} href={path} />
      <div className="tools-top">
        <div className="places">{places}</div>
        {shop.signIn && <a className="wide" href={`${path}/account`}><Icon name="person" /><span>{t.account}</span></a>}
        <button type="button" popoverTarget="find"><Icon name="search" /><span>{t.go}</span></button>
        <Link className="wide kept" href={`${path}/saved`} prefetch={false}><Icon name="heart" /><span>{t.saved}</span><KeptCount shop={shop.id} list="saved" words={[t.countOne, t.countMany]} /><Pending /></Link>
        <Link className="wide tobasket" href={`${path}/basket`} prefetch={false}><Icon name="basket" /><BasketTotal url={`${path}/basket/count`} name={t.basket} /><BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
      </div>
    </div></header>
    <div id="find" className="find" popover="auto"><div className="wrap">
      <SearchForm w={w} ready />
      <button type="button" className="quiet" popoverTarget="find" popoverTargetAction="hide" aria-label={t.close}><Icon name="close" /></button>
    </div></div>
    <Menu label={nav.called(t.allCategories)}>
      <SearchForm w={w} />
      {nav.side.map((s) => <ul key={s.on ?? "all"} data-on={s.on}>
        {!s.own && <li><Link href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></li>}
        {s.ways.map((c) => <li key={c.id}>
          <WayLink way={c} />
          {c.children.length > 0 && <ul>{c.children.map((x) => <li key={x.id}><WayLink way={x} /><Deeper way={x} /></li>)}</ul>}
        </li>)}
        {s.links && <ShopLinks w={w} from="menu" />}
        {!s.own && <li><Link href={`${path}/compare`} prefetch={false}>{t.compare}</Link></li>}
      </ul>)}
      <div className="places">{places}</div>
    </Menu>
  </>
}

/** At the thumb on a phone. The menu holds the way home and everything else. */
export function ClayDock({ w }: { w: Where }) {
  const { shop, t, path } = w
  return <nav className="dock" aria-label={t.mainMenu}>
    <button type="button" popoverTarget="menu"><Icon name="menu" />{calledAtThumb(w, t.categories)}</button>
    <Link href={`${path}/saved`} prefetch={false}><Icon name="heart" />{t.saved}<KeptCount shop={shop.id} list="saved" words={[t.countOne, t.countMany]} /><Pending /></Link>
    <Link href={`${path}/basket`} prefetch={false}><Icon name="basket" />{t.basket}<BasketCount url={`${path}/basket/count`} words={[t.countOne, t.countMany]} /><Pending /></Link>
  </nav>
}

/** Ruled columns, whose titles are for screen readers, and a last line. */
export function ClayFooter({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w, { foot } = navOf(w, categories)
  const { phone, whatsapp, email, tagline } = shop.brand
  return <footer className="foot">
    <div className="wrap columns">
      <div><Brand shop={shop} href={path} />{tagline[lang] && <p>{tagline[lang]}</p>}
        <p><a href={listOfCountries(shop)}>{t.shopIn} {countryName(country, lang)}. {t.changeCountry}</a></p>
        <p><Link href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link></p></div>
      {foot ? <FootColumns foot={foot} /> : categories.length > 0 && <div><h2>{t.categories}</h2><ul>
        {categories.slice(0, LISTED).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link></li>)}
      </ul></div>}
      {!foot && <FooterLinks w={w} />}
      {(phone || whatsapp || email) && <div><h2>{t.contact}</h2><ul>
        {phone && <li><a href={`tel:${phone}`}>{phone}</a></li>}
        {whatsapp && <li><a href={`https://wa.me/${whatsapp}`}>WhatsApp</a></li>}
        {email && <li><Email to={email} /></li>}
      </ul></div>}
    </div>
    <div className="last"><div className="wrap"><p>© {new Date().getFullYear()} {shop.name}</p></div></div>
  </footer>
}

/**
 * What staff put first fills the width of the page, several banners as slides. The name above it is then for screen readers and search engines (clay.css).
 * With no banner, the name stands beside the newest product that has a picture. A banner without a picture borrows one the same way.
 */
export function ClayLead({ w, banner, newest }: LeadProps) {
  const { shop, country, lang } = w, tagline = shop.brand.tagline[lang]
  const told = (banner?.kind === "banners" ? banner.banners : banner ? [banner] : []).flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, name: title.words }] : [] })
  const seen = newest.flatMap((p) => picturesOf(p, null, shop)[0] ?? []), star = told.length ? undefined : seen[0]
  const drawn = (i: number) => seen.length > 0 && <Picture picture={seen[i % seen.length]} alt="" sizes="(min-width: 700px) 45vw, 90vw" priority={i === 0} />
  return <>
    <div className="welcome">
      <div><h1>{shop.name} {countryName(country, lang)}</h1>{tagline && <p>{tagline}</p>}</div>
      {star && <Picture picture={star} alt="" sizes="(min-width: 900px) 30rem, 90vw" priority />}
    </div>
    {told.length > 0 && <div className="opening">{told.length > 1
      ? <Slides label={shop.name} names={told.map((x) => x.name)}>{told.map(({ b }, i) => <Banner key={i} w={w} banner={b} first={i === 0} sizes="100vw" still={drawn(i)} />)}</Slides>
      : <Banner w={w} banner={told[0]!.b} first sizes="100vw" still={drawn(0)} />}</div>}
  </>
}

/** One ruled row, each name beside one of its products. */
export function ClayCategories({ w, top, examples }: CategoriesProps) {
  const { shop, lang, t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
    <ul className="tiles">{top.map((c) => {
      const picture = pictureFor(shop, lang, "category", c.handle, examples.get(c.id))
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{picture && <Picture picture={picture} alt="" sizes="4rem" />}{c.name}<Pending /></Link></li>
    })}</ul>
  </section>
}

/** Articles as ruled rows: the picture, who wrote it and what it is about, and a button. */
export function ClayStories({ w, list, first, level: Title = "h2" }: Parameters<typeof ArticleCards>[0]) {
  return <ul className="stories">{list.map((a, i) => {
    const words = wordsOf(w, a), here = words?.foreign && w.lang
    return words && <li key={a.name}><article className="story" lang={words.foreign}>
      {a.picture && <OwnPicture w={w} picture={a.picture} sizes="(min-width: 900px) 320px, (min-width: 640px) 40vw, 100vw" main={first && i === 0} beside />}
      <div><Title><Link href={w.path + articleTail(a)} prefetch={false}>{words.title}<Pending /></Link></Title>
        <p className="when" lang={here}><Day date={a.date} lang={w.lang} /></p>
        {a.author && <p className="writer" lang={here}>{contentText(w.lang).by} {a.author}</p>}
        {words.description && <p className="about">{words.description}</p>}</div>
      {/* The name above is the link, and covers all of it. */}
      <span className="button" lang={here} aria-hidden>{clayText(w.lang).read}</span>
    </article></li>
  })}</ul>
}

/** The main categories above a list, in the same ruled row as on the home page. */
export async function ClayShelf({ w }: { w: Where }) {
  return <Subs w={w} below={tree(await menuCategories(w.shop))} />
}
/** The name of the category, and those beside it when none are below it: the page shows the ones below. */
export async function ClayCategoryTop({ w, handle, title }: CategoryTopProps) {
  const top = tree(await menuCategories(w.shop)), way = trail(top, handle)
  const beside = way.at(-1)?.children.length ? [] : way.at(-2)?.children ?? top
  return <><h1>{title}</h1>{beside.length > 1 && <Subs w={w} below={beside} />}</>
}
