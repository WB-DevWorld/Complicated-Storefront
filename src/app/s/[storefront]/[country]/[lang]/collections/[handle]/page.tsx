import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ReadAbout } from "@/components/articles"
import { AboutList, factsFor } from "@/components/catalogue/about-list"
import { ListPage } from "@/components/catalogue/list-page"
import { Listing } from "@/components/catalogue/listing"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { collections, inUse } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Search, where } from "@/lib/page"
import { listWords } from "@/seo/lists"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }

async function find({ params, searchParams }: Props) {
  const w = await where(params)
  const handle = decodeURIComponent((await params).handle)
  const collection = (await collections(w.shop)).find((c) => c.handle === handle)
  if (!collection) notFound()
  return { w, collection, scope: { collectionId: collection.id }, own: listWords(w.shop, "collection", handle, w.lang), tail: `/collections/${encodeURIComponent(handle)}`, query: { ...readQuery(await searchParams), q: undefined } }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, collection, scope, own, tail, query } = await find(props)
  const m = await market(w.shop, w.country)
  return listingMeta(w, { tail, title: collection.title, own, facts: await factsFor(w, scope), page: query.page, filtered: isFiltered(query), empty: !m || !(await inUse(w.shop, m.region)).collections.has(collection.id) })
}
export default async function CollectionPage(props: Props) {
  const { w, collection, scope, own, tail, query } = await find(props)
  const first = query.page === 1 && !isFiltered(query)
  return <>
    <Breadcrumbs where={w} items={[{ name: collection.title, tail }]} />
    <ListPage w={w} name={collection.title} intro={first && own.intro && <div className="intro"><p>{own.intro}</p></div>} about={first && <AboutList w={w} scope={scope} />}>
      <Listing w={w} tail={tail} title={collection.title} heading={collection.title} query={query} scope={scope} />
    </ListPage>
    {first && <ReadAbout w={w} to={`/collections/${collection.handle}`} />}
  </>
}
