import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Listing } from "@/components/catalogue/listing"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { collections, inUse } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Search, where } from "@/lib/page"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }

async function find({ params, searchParams }: Props) {
  const w = await where(params)
  const handle = decodeURIComponent((await params).handle)
  const collection = (await collections(w.shop)).find((c) => c.handle === handle)
  if (!collection) notFound()
  return { w, collection, tail: `/collections/${encodeURIComponent(handle)}`, query: { ...readQuery(await searchParams), q: undefined } }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, collection, tail, query } = await find(props)
  const m = await market(w.shop, w.country)
  return listingMeta(w, { tail, title: collection.title, page: query.page, filtered: isFiltered(query), empty: !m || !(await inUse(w.shop, m.region)).collections.has(collection.id) })
}
export default async function CollectionPage(props: Props) {
  const { w, collection, tail, query } = await find(props)
  return <>
    <Breadcrumbs where={w} items={[{ name: collection.title, tail }]} />
    <h1>{collection.title}</h1>
    <Listing w={w} tail={tail} title={collection.title} query={query} scope={{ collectionId: collection.id }} />
  </>
}
