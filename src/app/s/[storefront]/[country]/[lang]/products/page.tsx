import type { Metadata } from "next"
import { AboutList, factsFor } from "@/components/catalogue/about-list"
import { ListPage } from "@/components/catalogue/list-page"
import { Listing } from "@/components/catalogue/listing"
import { kindsNear } from "@/components/catalogue/near"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { partsOf } from "@/components/designs"
import { type Params, type Search, where } from "@/lib/page"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"

type Props = { params: Params; searchParams: Search }
const tail = "/products"
const read = async (s: Search) => ({ ...readQuery(await s), q: undefined })

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const w = await where(params)
  const query = await read(searchParams)
  return listingMeta(w, { tail, title: w.t.allProducts, facts: await factsFor(w, {}), page: query.page, filtered: isFiltered(query), translated: true })
}
export default async function AllProducts({ params, searchParams }: Props) {
  const w = await where(params), query = await read(searchParams), { Shelf } = partsOf(w.shop)
  return <>
    <Breadcrumbs where={w} items={[{ name: w.t.allProducts, tail }]} />
    <ListPage w={w} name={w.t.allProducts} below={Shelf && <Shelf w={w} />} about={query.page === 1 && !isFiltered(query) && <AboutList w={w} scope={{}} />}>
      <Listing w={w} tail={tail} title={w.t.allProducts} heading={w.t.allProducts} query={query} near={await kindsNear(w)} />
    </ListPage>
  </>
}
