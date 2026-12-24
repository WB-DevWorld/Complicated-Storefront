import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { AboutList, factsFor, PriceLink, pricesFor } from "@/components/catalogue/about-list"
import { ListPage } from "@/components/catalogue/list-page"
import { Listing } from "@/components/catalogue/listing"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { trail, tree } from "@/components/catalogue/tree"
import { branch, brands, categories } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Search, where } from "@/lib/page"
import { listWords } from "@/seo/lists"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string; brand: string }>; searchParams: Search }

/** One brand in one category, such as /categories/drills/bosch. Only those `brandsIn` finds worth a page exist: the rest are filters. */
async function find({ params, searchParams }: Props) {
  const w = await where(params), p = await params
  const [m, all] = await Promise.all([market(w.shop, w.country), categories(w.shop)])
  const steps = trail(tree(all), decodeURIComponent(p.handle)), category = steps.at(-1)
  const brand = m && category && (await brands(w.shop, m.region)).inCategory.get(category.id)?.find((b) => b.handle === p.brand)
  if (!category || !brand) notFound()
  const up = `/categories/${encodeURIComponent(category.handle)}`
  const hidden = listWords(w.shop, "category", category.handle, w.lang).hidden || listWords(w.shop, "brand", brand.handle, w.lang).hidden
  return { w, steps, title: `${brand.name} ${category.name}`, tail: `${up}/${brand.handle}`, prices: `${encodeURIComponent(category.handle)}/${brand.handle}`, hidden, scope: { categoryIds: branch(all, category.id), brands: brand.names }, query: { ...readQuery(await searchParams), q: undefined } }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, title, tail, prices, hidden, scope, query } = await find(props)
  return listingMeta(w, { tail, title, own: { hidden }, page: query.page, filtered: isFiltered(query), facts: await factsFor(w, scope), as: (await pricesFor(w, prices)) && "shop" })
}
export default async function BrandInCategory(props: Props) {
  const { w, steps, title, tail, prices, scope, query } = await find(props)
  return <>
    <Breadcrumbs where={w} items={[...steps.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: title, tail }]} />
    <ListPage w={w} name={title} about={query.page === 1 && !isFiltered(query) && <><AboutList w={w} scope={scope} /><PriceLink w={w} path={prices} /></>}>
      <Listing w={w} tail={tail} title={title} heading={title} query={query} scope={scope} />
    </ListPage>
  </>
}
