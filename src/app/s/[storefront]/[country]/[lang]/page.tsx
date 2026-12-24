import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { Icon, Pending } from "@/components"
import { HomeArticles } from "@/components/articles"
import { Products } from "@/components/catalogue/product-card"
import { menuCategories, tree } from "@/components/catalogue/tree"
import { Banner, Banners, HomeWords, said } from "@/components/content"
import { homeOf, partsOf } from "@/components/designs"
import { Lead as UsualLead, type Row, Shelf } from "@/components/designs/home"
import { branch, collections, countOfEach, firstOfEach, listing } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { homeMeta } from "@/seo/metadata"
import { ShopData } from "@/seo/structured"
import type { Section } from "@/settings/content"

const RAILS = 4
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
  const { Lead, Categories, Shelves, order, many, kinds: most } = partsOf(shop)
  const newest = m && (await listing(shop, m.region, { sort: "newest", filters: { inStock: true }, limit: top.length ? many : 24, offset: 0 }))
  const selling = m && { w, currency: m.region.currency_code, rates }
  const Own = homeOf(shop)
  if (Own) return <Own w={w} selling={selling} region={m?.region} canPay={Boolean(m?.canPay)} all={all} top={top} sets={sets} newest={newest} />
  const arranged = shop.content.home.length ? shop.content.home : order
  // Banners at the very top belong to the design's opening, so a design can put them beside something.
  const start = arranged[0], banner = start?.kind === "banner" || start?.kind === "banners" ? start : undefined
  const parts = banner ? arranged.slice(1) : arranged
  const kinds = top.slice(0, most)
  const groups = Categories && m ? kinds.map((c) => ({ id: c.id, categoryIds: branch(all, c.id) })) : []
  const [examples, counts] = m && groups.length ? await Promise.all([firstOfEach(shop, m.region, groups), countOfEach(shop, m.region, groups)]) : [new Map(), new Map()]
  // One picture on a page may have priority. It is the opening's, or else the newest product's.
  const taken = Lead !== UsualLead || (banner && (banner.kind === "banner" ? [banner] : banner.banners).some((b) => b.picture))
  const row = (name: string, tail: string, ask: { categoryIds?: string[]; collectionId?: string }): Row => ({ name, href: path + tail,
    products: async () => (await listing(shop, m!.region, { ...ask, filters: { inStock: true }, sort: "newest", limit: many, offset: 0 })).products })
  const full = selling && newest !== null && newest.count > 0

  const Part = ({ part }: { part: Section }) => {
    switch (part.kind) {
      case "banner": return <Banner w={w} banner={part} />
      case "banners": return <Banners w={w} part={part} />
      case "words": return <HomeWords w={w} part={part} />
      case "articles": return <HomeArticles w={w} part={part} />
      case "categories": return Categories && top.length > 0 ? <Categories w={w} top={kinds} examples={examples} counts={counts} /> : top.length > 0 && <section aria-labelledby="kinds" className="section">
        <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
        <ul className="tiles">{top.slice(0, 8).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Icon name="next" /><Pending /></Link></li>)}</ul>
      </section>
      case "newest": return <>
        {full ? <section aria-labelledby="newest" className="section">
          <header><h2 id="newest">{t.newest}</h2><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></header>
          <Products list={newest.products} rail={top.length > 0} first={!taken} {...selling} />
        </section> : <div className="nothing"><p>{t.empty}</p></div>}
        {m && !m.canPay && <p className="panel">{t.noCheckout}</p>}
      </>
      case "shelves": return full && top.length > 0 && <Shelves rows={top.slice(0, RAILS).map((c) => row(c.name, `/categories/${c.handle}`, { categoryIds: branch(all, c.id) }))} selling={selling} />
      case "category": {
        const c = all.find((x) => x.handle === part.handle)
        return full && c && <Shelf row={row(said(shop, part.title, lang)?.words ?? c.name, `/categories/${c.handle}`, { categoryIds: branch(all, c.id) })} selling={selling} />
      }
      case "collection": {
        const c = sets.find((x) => x.handle === part.handle)
        return full && c && <Shelf row={row(said(shop, part.title, lang)?.words ?? c.title, `/collections/${c.handle}`, { collectionId: c.id })} selling={selling} />
      }
    }
  }
  return <>
    <ShopData where={w} />
    <Lead w={w} top={top} banner={banner} newest={full ? newest.products : []} brands={full ? newest.facets.brands : []} selling={selling} examples={examples} counts={counts} />
    {parts.map((part, i) => <Part key={i} part={part} />)}
    {!shop.content.home.length && <HomeArticles w={w} />}
    {m && !m.canPay && !parts.some((p) => p.kind === "newest") && <p className="panel">{t.noCheckout}</p>}
  </>
}
