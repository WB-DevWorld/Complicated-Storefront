import Link from "next/link"
import type { place } from "@/lib/page"
import { Brand, Icon, Pending } from ".."
import { BasketCount } from "../basket-count"
import type { Branch } from "../catalogue/tree"
import { ShopNotice } from "../content"
import { Account, CategoryMenu, Places, SearchForm } from "../header"

const LINKS = 5

/** Categories on the left, the shop's name in the middle, search and basket on the right. Search opens without scripts. */
export function BloomHeader({ w, categories }: { w: ReturnType<typeof place>; categories: Branch[] }) {
  const { shop, t, path } = w
  return <>
    <a className="skip" href="#main">{t.skip}</a>
    <ShopNotice w={w} />
    <header className="top">
      <div className="masthead"><div className="wrap"><Places w={w} /></div></div>
      <div className="bar"><div className="wrap">
        <nav aria-label={t.mainMenu}>
          {categories.length > 0 && <button type="button" popoverTarget="menu" aria-label={t.allCategories}><Icon name="menu" /></button>}
          {categories.slice(0, LINKS).map((c) => <Link key={c.id} href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link>)}
        </nav>
        <Brand shop={shop} href={path} />
        <div className="ends">
          <Account w={w} className="desk" />
          <button type="button" popoverTarget="find" aria-label={t.go}><Icon name="search" /></button>
          <Link className="desk" href={`${path}/saved`} prefetch={false}><Icon name="heart" /><span className="unseen">{t.saved}</span><Pending /></Link>
          <Link className="desk" href={`${path}/basket`} prefetch={false}><Icon name="basket" />{t.basket}<BasketCount url={`${path}/basket/count`} words={t.items} /><Pending /></Link>
        </div>
      </div></div>
    </header>
    <div id="find" className="find" popover="auto"><SearchForm w={w} ready /></div>
    <CategoryMenu w={w} categories={categories} />
  </>
}
