import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { Icon } from "@/components"
import { colours } from "@/components/look"
import { sale } from "@/components/catalogue/offer"
import { searchesAll } from "@/lib/all-stores"
import { listing } from "@/lib/catalogue"
import type { Language, Storefront } from "@/lib/config"
import { market, NoAnswer, Refused } from "@/lib/medusa"
import { money } from "@/lib/money"
import { allNeighbours } from "@/lib/neighbours"
import { type Params, where } from "@/lib/page"
import { outside } from "@/media/address"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  // Not for search engines: each shop is found by its own pages, never by another shop's list.
  return { title: (await where(params)).t.otherShops, robots: { index: false } }
}
const FEW = 3
/** The other shops on the platform that chose to be found, each in its own colours. The page never says who is signed in. */
export default async function Shops({ params }: { params: Params }) {
  const w = await where(params), { t, shop } = w, list = await allNeighbours(w)
  if (!shop.access?.showsOthers) notFound()
  return <>
    <h1>{t.otherShops}</h1><p className="intro">{t.otherShopsWhy}</p>
    {list.length > 0 && searchesAll(shop) && <form action={`${w.path}/shops/search`} className="row everywhere"><input type="text" enterKeyHint="search" name="q" maxLength={100} aria-label={t.allWhat} placeholder={t.allWhat} required /><button>{t.allTitle}</button></form>}
    {!list.length && <div className="nothing"><Icon name="grid" /><p>{t.otherShopsNone}</p><p><a className="button" href={w.path}>{t.keepShopping}</a></p></div>}
    <div className="me-shops">{list.map((s) => <section className="panel" key={s.id} style={colours(s.shop)} aria-labelledby={`shop-${s.id}`}>
      <header>{s.shop.brand.logoUrl && <img src={outside(s.shop, s.shop.brand.logoUrl)} alt="" loading="lazy" />}<div><h2 id={`shop-${s.id}`} lang={s.language}>{s.name}</h2><p className="soft">{s.address}</p></div></header>
      {s.tagline && <p lang={s.language}>{s.tagline}</p>}
      <Suspense fallback={<ul className="me-wares" aria-hidden>{Array.from({ length: FEW }, (_, i) => <li key={i}><span className="pic wait" /></li>)}</ul>}><Wares w={w} s={s.shop} url={s.url} language={s.language} /></Suspense>
      <p className="row"><a className="button" href={s.url} hrefLang={s.language}>{t.visit} <span className="unseen">{s.name}</span></a>
        {s.signedIn && <a href={s.signedIn}>{t.visitSignedIn}<span className="unseen">: {s.name}</span></a>}</p>
    </section>)}</div>
  </>
}
/** A few of the newest things in that shop, at that shop's prices. A shop that doesn't answer is still listed. */
async function Wares({ w: { country, t }, s, url, language }: { w: Awaited<ReturnType<typeof where>>; s: Storefront; url: string; language: Language }) {
  try {
    const m = await market(s, country), found = m && (await listing(s, m.region, { filters: { inStock: true }, sort: "newest", limit: FEW, offset: 0 })).products
    if (!found?.length) return null
    return <><h3>{t.shopNew}</h3><ul className="me-wares">{found.map((p) => {
      const low = p.variants.filter((v) => v.calculated_price).sort((a, b) => a.calculated_price!.calculated_amount - b.calculated_price!.calculated_amount)[0], was = sale(low)
      return <li key={p.id}><a href={`${url}/products/${encodeURIComponent(p.handle)}`}><Picture picture={picturesOf(p, null, s)[0]} alt="" sizes="(min-width: 900px) 10rem, 30vw" /><span lang={language}>{p.title}</span>
        {low && <span className="price">{was && <s className="was"><span className="unseen">{t.priceBefore}: </span>{money(was.was, m!.region.currency_code, language)}</s>} {money(low.calculated_price!.calculated_amount, m!.region.currency_code, language)}</span>}</a></li> })}</ul></>
  } catch (error) {
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    return null
  }
}
