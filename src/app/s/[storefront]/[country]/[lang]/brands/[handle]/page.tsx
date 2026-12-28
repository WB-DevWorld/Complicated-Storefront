import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ReadAbout } from "@/components/articles"
import { factsFor, listFacts, pricesFor } from "@/commerce/list"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { brands, categories, ENOUGH } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Search, where } from "@/lib/page"
import { listWords } from "@/seo/lists"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import { seoText } from "@/text/seo"
import { List } from "../../list"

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
  const { w, made, brand, scope, tail, own, query } = await find(props), name = brand.name
  const first = query.page === 1 && !isFiltered(query)
  const kinds = first ? (await categories(w.shop)).filter((c) => made.inCategory.get(c.id)?.some((b) => b.handle === brand.handle)) : []
  return <>
    <Breadcrumbs where={w} items={[{ name: seoText(w.lang).brands, tail: "/brands" }, { name, tail }]} />
    <List facts={await listFacts(w, { kind: "brand", name, tail, query, scope, intro: first ? own.intro : null, prices: `brands/${brand.handle}`,
      below: kinds.map((c) => ({ id: c.id, name: c.name, href: `${w.path}/categories/${encodeURIComponent(c.handle)}/${brand.handle}` })) })} />
    {first && <ReadAbout w={w} to={`/brands/${brand.handle}`} />}
  </>
}
