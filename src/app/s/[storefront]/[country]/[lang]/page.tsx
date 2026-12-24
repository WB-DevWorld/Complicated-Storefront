import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { Suspense } from "react"
import { Icon, Pending } from "@/components"
import { Products, type Selling, WaitingRail } from "@/components/catalogue/product-card"
import { type Branch, menuCategories, tree } from "@/components/catalogue/tree"
import { Banner, HomeWords, said } from "@/components/content"
import { partsOf } from "@/components/designs"
import { branch, collections, firstOfEach, listing } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import { market, type Region } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { homeMeta } from "@/seo/metadata"
import { ShopData } from "@/seo/structured"
import type { Section } from "@/settings/content"

const RAIL = 6, RAILS = 4, KINDS = 10
/** For a shop whose staff arranged nothing. */
const USUAL: Section[] = [{ kind: "categories" }, { kind: "newest" }, { kind: "shelves" }]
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
  const [m, rates, all, sets] = await Promise.all([market(shop, country), ratesFor(shop), menuCategories(shop),
    shop.content.home.some((p) => p.kind === "collection") ? collections(shop).catch(() => []) : []])
  const top = tree(all)
  const newest = m && (await listing(shop, m.region, { sort: "newest", filters: { inStock: true }, limit: top.length ? RAIL : 24, offset: 0 }))
  const selling = m && { w, currency: m.region.currency_code, rates }
  const { Lead, Categories } = partsOf(shop)
  const chosen = shop.content.home.length ? shop.content.home : USUAL
  const banner = Lead && chosen[0]?.kind === "banner" ? chosen[0] : undefined
  const parts = banner ? chosen.slice(1) : chosen
  const kinds = top.slice(0, KINDS)
  const examples = Categories && m && parts.some((p) => p.kind === "categories")
    ? await firstOfEach(shop, m.region, kinds.map((c) => ({ id: c.id, categoryIds: branch(all, c.id) }))) : new Map()
  const full = selling && newest !== null && newest.count > 0

  const Part = ({ part }: { part: Section }) => {
    switch (part.kind) {
      case "banner": return <Banner w={w} banner={part} first={part === parts[0]} />
      case "words": return <HomeWords w={w} part={part} />
      case "categories": return Categories && top.length > 0 ? <Categories w={w} top={kinds} examples={examples} /> : top.length > 0 && <section aria-labelledby="kinds" className="section">
        <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
        <ul className="tiles">{top.slice(0, 8).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Icon name="next" /><Pending /></Link></li>)}</ul>
      </section>
      case "newest": return <>
        {full ? <section aria-labelledby="newest" className="section">
          <header><h2 id="newest">{t.newest}</h2><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></header>
          <Products list={newest.products} rail={top.length > 0} first={!Lead} {...selling} />
        </section> : <div className="nothing"><p>{t.empty}</p></div>}
        {m && !m.canPay && <p className="panel">{t.noCheckout}</p>}
      </>
      case "shelves": return full && top.slice(0, RAILS).map((c) => <Shelf key={c.id} name={c.name} to={`/categories/${c.handle}`} ask={{ categoryIds: branch(all, c.id) }} region={m.region} selling={selling} />)
      case "category": {
        const c = all.find((x) => x.handle === part.handle)
        return full && c && <Shelf name={said(shop, part.title, lang)?.words ?? c.name} to={`/categories/${c.handle}`} ask={{ categoryIds: branch(all, c.id) }} region={m.region} selling={selling} />
      }
      case "collection": {
        const c = sets.find((x) => x.handle === part.handle)
        return full && c && <Shelf name={said(shop, part.title, lang)?.words ?? c.title} to={`/collections/${c.handle}`} ask={{ collectionId: c.id }} region={m.region} selling={selling} />
      }
    }
  }
  return <>
    <ShopData where={w} />
    {Lead ? <Lead w={w} banner={banner} newest={newest?.products ?? []} selling={selling} /> : <div className="welcome"><h1>{shop.name} {countryName(country, lang)}</h1>{shop.brand.tagline[lang] && <p>{shop.brand.tagline[lang]}</p>}</div>}
    {parts.map((part, i) => <Part key={i} part={part} />)}
    {m && !m.canPay && !parts.some((p) => p.kind === "newest") && <p className="panel">{t.noCheckout}</p>}
  </>
}

type Row = { name: string; to: string; ask: { categoryIds?: string[]; collectionId?: string }; region: Region; selling: Selling }
/** One row of products. It comes after the rest of the page, and not at all with fewer than two. */
function Shelf(row: Row) {
  return <Suspense fallback={<section className="section"><header><h2>{row.name}</h2></header><WaitingRail /></section>}><Filled {...row} /></Suspense>
}
async function Filled({ name, to, ask, region, selling }: Row) {
  const { w } = selling
  const { products } = await listing(w.shop, region, { ...ask, filters: { inStock: true }, sort: "newest", limit: RAIL, offset: 0 })
  return products.length < 2 ? null : <section className="section" aria-label={name}>
    <header><h2>{name}</h2><Link href={w.path + to} prefetch={false}>{w.t.seeAll}<span className="unseen">: {name}</span><Pending /></Link></header>
    <Products list={products} rail {...selling} />
  </section>
}
