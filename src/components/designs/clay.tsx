import Link from "next/link"
import { countryName, languagesFor } from "@/lib/countries"
import type { place } from "@/lib/page"
import { Brand, Icon, Pending } from ".."
import { BasketCount } from "../basket-count"
import type { Branch } from "../catalogue/tree"
import { ShopLinks, ShopNotice } from "../content"
import { Menu } from "../menu"

type Where = ReturnType<typeof place>
/** Beside the button that opens all of them. */
const SHELVES = 3

/** One line: the ways in on the left, the name in the middle, and search and the basket on the right. */
export function Header({ w, categories }: { w: Where; categories: Branch[] }) {
  const { shop, country, lang, t, path } = w
  const places = <>
    <a href={shop.publicPath || "/"}><Icon name="place" /><span className="unseen">{t.changeCountry}: </span>{countryName(country, lang)}</a>
    {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} lang={l} href={`${shop.publicPath}/${country}/${l}`}>{new Intl.DisplayNames([l], { type: "language" }).of(l)}</a>)}
  </>
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top"><div className="wrap">
      <nav className="ways" aria-label={t.mainMenu}>
        <button type="button" popoverTarget="menu"><Icon name="menu" /><span>{t.categories}</span></button>
        {categories.slice(0, SHELVES).map((c) => <Link key={c.id} href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link>)}
      </nav>
      <Brand shop={shop} href={path} />
      <div className="tools-top">
        <div className="places">{places}</div>
        {shop.signIn && <a className="wide" href={`${path}/account`}><Icon name="person" /><span>{t.account}</span></a>}
        <button type="button" popoverTarget="find"><Icon name="search" /><span>{t.go}</span></button>
        <Link className="wide tobasket" href={`${path}/basket`} prefetch={false}><Icon name="basket" /><span>{t.basket}</span><BasketCount url={`${path}/basket/count`} words={t.items} /><Pending /></Link>
      </div>
    </div></header>
    <div id="find" className="find" popover="auto"><form className="wrap" action={`${path}/search`} role="search">
      <input type="search" name="q" aria-label={t.search} placeholder={t.searchHint} enterKeyHint="search" autoComplete="off" maxLength={100} autoFocus />
      <button type="submit">{t.go}</button>
      <button type="button" className="quiet" popoverTarget="find" popoverTargetAction="hide" aria-label={t.close}><Icon name="close" /></button>
    </form></div>
    <Menu label={t.allCategories}>
      <ul>
        <li><Link href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></li>
        {categories.map((c) => <li key={c.id}>
          <Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link>
          {c.children.length > 0 && <ul>{c.children.map((x) => <li key={x.id}><Link href={`${path}/categories/${x.handle}`} prefetch={false}>{x.name}</Link></li>)}</ul>}
        </li>)}
        <ShopLinks w={w} from="menu" />
      </ul>
      <div className="places">{places}</div>
    </Menu>
  </>
}
