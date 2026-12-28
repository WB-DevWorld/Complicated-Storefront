import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { pictureOf, Price, storesFor, wayTo } from "@/components/all-stores"
import { Away } from "@/components/away"
import { FilterForm, ListFrame } from "@/components/catalogue/filter-form"
import { pageNumbers, PER_PAGE, readQuery } from "@/components/catalogue/query"
import { searchAll, searchesAll } from "@/lib/all-stores"
import { inOtherWords } from "@/lib/find"
import { market } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { Picture } from "@/media/picture"
import { SORTS } from "@/settings/all-stores"
import { fill } from "@/text/seo"

type Props = { params: Params; searchParams: Search }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // Not for search engines: every product has its page in the shop that sells it.
  return { title: (await where(params)).t.allTitle, robots: { index: false } }
}
/** One search through this shop and the others it may name. A result leads to the shop that sells it. */
export default async function SearchAll({ params, searchParams }: Props) {
  const w = await where(params), { t, shop, country, lang, path } = w
  if (!searchesAll(shop)) notFound()
  const raw = await searchParams, { q, page, inStock, sort: asked } = readQuery(raw), stores = storesFor(w), only = stores.get(one(raw.shop) ?? ""), here = `${path}/shops/search`
  const sort = SORTS.find((s) => s === asked) ?? "relevance"
  const box = <><h1>{t.allTitle}</h1><p className="intro">{t.allWhy}</p>
    <form action={here} className="row everywhere"><input type="text" enterKeyHint="search" name="q" defaultValue={q} maxLength={100} aria-label={t.allWhat} placeholder={t.allWhat} required /><button>{t.search}</button></form></>
  if (!q) return box
  const m = await market(shop, country)
  if (!m) return <>{box}<Away w={w} /></>
  const found = await searchAll({ stores: [...stores.keys()], country, currency: m.region.currency_code, q, also: inOtherWords(q, shop.search.synonyms), store: only?.id, inStock: inStock || undefined, sort, limit: PER_PAGE, offset: (Math.min(page, 80) - 1) * PER_PAGE })
  if (!found) return <>{box}<div className="nothing"><p role="status">{t.allSilent}</p><p><Link className="button" href={`${path}/search?${new URLSearchParams({ q })}`} prefetch={false}>{t.searchFor} “{q}”: {shop.name}</Link></p></div></>
  const last = Math.max(1, Math.ceil(found.count / PER_PAGE))
  if (page > last) notFound()
  const link = (more: { shop?: string; page?: number; stock?: boolean }) => {
    const u = new URLSearchParams({ q }), at = "shop" in more ? more.shop : only?.id, stock = more.stock ?? inStock
    if (sort !== "relevance") u.set("sort", sort)
    if (stock) u.set("stock", "1")
    if (at) u.set("shop", at)
    if (more.page && more.page > 1) u.set("page", String(more.page))
    return `${here}?${u}`
  }
  // A shop that hid or closed since the question is left out.
  const goods = found.goods.filter((g) => stores.has(g.store)), some = found.stores.filter((s) => stores.has(s.store)), names = { relevance: t.sort_relevance, "price-asc": t.sort_price_asc, "price-desc": t.sort_price_desc }
  return <>{box}
    {found.read && <p>{t.allRead} “{found.read}”.</p>}
    {found.partly && found.count > 0 && <p>{t.closest}</p>}
    {(some.length > 1 || only) && <ul className="used" aria-label={t.offersShop}>
      <li><Link rel="nofollow" prefetch={false} href={link({ shop: undefined })} aria-current={only ? undefined : "true"}>{t.allEvery}</Link></li>
      {(only ? [{ store: only.id, count: found.count }] : some.slice(0, 12)).map((s) => <li key={s.store}><Link rel="nofollow" prefetch={false} href={link({ shop: s.store })} aria-current={only ? "true" : undefined}>{stores.get(s.store)!.name} <span className="soft">{s.count}</span></Link></li>)}
    </ul>}
    <ListFrame className="list">
      <div className="tools"><p className="soft" role="status">{found.more && `${t.allMore} `}{found.count} {new Intl.PluralRules(lang).select(found.count) === "one" ? t.result : t.results}</p>
        <div className="row"><Link rel="nofollow" prefetch={false} href={link({ stock: !inStock })} aria-current={inStock ? "true" : undefined}>{inStock ? `${t.takeOff} ${t.inStock}` : t.inStock}</Link>
          <FilterForm action={here} eager><input type="hidden" name="q" value={q} />{only && <input type="hidden" name="shop" value={only.id} />}{inStock && <input type="hidden" name="stock" value="1" />}
            <select key={sort} name="sort" aria-label={t.sort} defaultValue={sort}>{SORTS.map((s) => <option key={s} value={s}>{names[s]}</option>)}</select><noscript><button>{t.go}</button></noscript></FilterForm></div></div>
      {!goods.length && <div className="nothing"><h2>{t.noneFor} “{q}”</h2><p>{t.tryThis}</p></div>}
      <h2 className="unseen">{t.products}</h2>
      <ul className="grid">{goods.map((g) => { const s = stores.get(g.store)!; return <li className="card" key={`${g.store} ${g.item}`}>
        <a href={wayTo(stores, g)} hrefLang={s.language}><span className="pics"><Picture picture={pictureOf(stores, g)} alt="" sizes="(min-width: 640px) 220px, 50vw" /></span>
          <h3 lang={s.language}>{g.title}</h3><span className="cost"><Price w={w} x={g} /></span>{!g.inStock && <span className="gone">{t.outOfStock}</span>}</a>
        <p className="soft at">{s.own ? t.allThis : s.name}</p>
        {g.offers > 1 && <p className="at"><Link rel="nofollow" prefetch={false} href={`${path}/shops/offers?${new URLSearchParams({ shop: g.store, product: g.handle })}`}>{fill(t.offersIn, { count: String(g.offers) })}<span className="unseen">: {g.title}</span></Link></p>}
      </li> })}</ul>
      {last > 1 && <nav className="pages" aria-label={t.pages}>
        {page > 1 && <a rel="nofollow prev" href={link({ page: page - 1 })}>{t.prev}</a>}
        {pageNumbers(page, last).map((n, i) => n === null ? <span key={`gap${i}`} aria-hidden>…</span> : n === page ? <span key={n} aria-current="page"><span className="unseen">{t.page} </span>{n}</span> : <a key={n} rel="nofollow" href={link({ page: n })}><span className="unseen">{t.page} </span>{n}</a>)}
        {page < last && <a rel="nofollow next" href={link({ page: page + 1 })}>{t.nextPage}</a>}
      </nav>}
    </ListFrame>
  </>
}
