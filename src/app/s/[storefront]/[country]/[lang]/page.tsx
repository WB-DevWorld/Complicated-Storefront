import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { Suspense } from "react"
import { Icon, Pending } from "@/components"
import { Products, type Selling, WaitingRail } from "@/components/catalogue/product-card"
import { type Branch, menuCategories, tree } from "@/components/catalogue/tree"
import { branch, listing } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import { market, type Region } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { homeMeta } from "@/seo/metadata"
import { ShopData } from "@/seo/structured"

const RAIL = 6, RAILS = 4
type Props = { params: Params; searchParams: Search }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return homeMeta(await where(params))
}

export default async function Home({ params, searchParams }: Props) {
  const w = await where(params)
  const { shop, country, lang, t, path } = w
  // Searches had this address before they had a page of their own.
  const { q: asked, page } = await searchParams
  const q = one(asked)
  if (q) redirect(`${w.url}/search?${new URLSearchParams({ q })}`)
  // Nor does this page have numbered ones: /products does.
  if (page !== undefined && one(page) !== "1") notFound()
  const [m, rates, all] = await Promise.all([market(shop, country), ratesFor(shop), menuCategories(shop)])
  const top = tree(all)
  const newest = m && (await listing(shop, m.region, { sort: "newest", filters: { inStock: true }, limit: top.length ? RAIL : 24, offset: 0 }))
  const selling = m && { w, currency: m.region.currency_code, rates }
  return <>
    <ShopData where={w} />
    <div className="welcome"><h1>{shop.name} {countryName(country, lang)}</h1>{shop.brand.tagline[lang] && <p>{shop.brand.tagline[lang]}</p>}</div>
    {top.length > 0 && <section aria-labelledby="kinds" className="section">
      <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
      <ul className="tiles">{top.slice(0, 8).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Icon name="next" /><Pending /></Link></li>)}</ul>
    </section>}
    {selling && newest?.count ? <section aria-labelledby="newest" className="section">
      <header><h2 id="newest">{t.newest}</h2><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></header>
      <Products list={newest.products} rail={top.length > 0} first {...selling} />
    </section> : <div className="nothing"><p>{t.empty}</p></div>}
    {m && !m.canPay && <p className="panel">{t.noCheckout}</p>}
    {selling && newest !== null && newest.count > 0 && top.slice(0, RAILS).map((c) =>
      <Suspense key={c.id} fallback={<section className="section"><header><h2>{c.name}</h2></header><WaitingRail /></section>}>
        <Shelf of={c} ids={branch(all, c.id)} region={m.region} selling={selling} />
      </Suspense>)}
  </>
}

async function Shelf({ of, ids, region, selling }: { of: Branch; ids: string[]; region: Region; selling: Selling }) {
  const { w } = selling
  const { products } = await listing(w.shop, region, { categoryIds: ids, filters: { inStock: true }, sort: "newest", limit: RAIL, offset: 0 })
  return products.length < 2 ? null : <section className="section" aria-label={of.name}>
    <header><h2>{of.name}</h2><Link href={`${w.path}/categories/${of.handle}`} prefetch={false}>{w.t.seeAll}<span className="unseen">: {of.name}</span><Pending /></Link></header>
    <Products list={products} rail {...selling} />
  </section>
}
