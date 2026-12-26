import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ReadAbout } from "@/components/articles"
import { Pending } from "@/components"
import { AboutList, factsFor, PriceLink, pricesFor } from "@/components/catalogue/about-list"
import { ListPage } from "@/components/catalogue/list-page"
import { Listing } from "@/components/catalogue/listing"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { brands, categories, ENOUGH } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Search, where } from "@/lib/page"
import { listWords } from "@/seo/lists"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import { seoText } from "@/text/seo"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }

async function find({ params, searchParams }: Props) {
  const w = await where(params), m = await market(w.shop, w.country)
  const { handle } = await params
  const made = m && (await brands(w.shop, m.region)), brand = made?.brands.find((b) => b.handle === handle)
  if (!made || !brand) notFound()
  return { w, made, brand, scope: { brands: brand.names }, tail: `/brands/${handle}`, own: listWords(w.shop, "brand", handle, w.lang), query: { ...readQuery(await searchParams), q: undefined } }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, brand, scope, tail, own, query } = await find(props)
  return listingMeta(w, { tail, title: brand.name, own, page: query.page, filtered: isFiltered(query), empty: brand.count < ENOUGH, facts: await factsFor(w, scope), as: (await pricesFor(w, `brands/${brand.handle}`)) && "shop" })
}
export default async function BrandPage(props: Props) {
  const { w, made, brand, scope, tail, own, query } = await find(props)
  const first = query.page === 1 && !isFiltered(query)
  const kinds = first ? (await categories(w.shop)).filter((c) => made.inCategory.get(c.id)?.some((b) => b.handle === brand.handle)) : []
  return <>
    <Breadcrumbs where={w} items={[{ name: seoText(w.lang).brands, tail: "/brands" }, { name: brand.name, tail }]} />
    <ListPage w={w} name={brand.name} intro={first && own.intro && <div className="intro"><p>{own.intro}</p></div>}
      about={first && <><AboutList w={w} scope={scope} /><PriceLink w={w} path={`brands/${brand.handle}`} /></>}
      below={kinds.length > 0 && <ul className="subs">{kinds.map((c) => <li key={c.id}><Link href={`${w.path}/categories/${encodeURIComponent(c.handle)}/${brand.handle}`} prefetch={false}>{c.name}<Pending /></Link></li>)}</ul>}>
      <Listing w={w} tail={tail} title={brand.name} heading={brand.name} query={query} scope={scope} />
    </ListPage>
    {first && <ReadAbout w={w} to={`/brands/${brand.handle}`} />}
  </>
}
