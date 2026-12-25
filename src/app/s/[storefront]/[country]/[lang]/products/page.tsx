import type { Metadata } from "next"
import { factsFor, listFacts } from "@/commerce/list"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { type Params, type Search, where } from "@/lib/page"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import { List } from "../list"

type Props = { params: Params; searchParams: Search }
const tail = "/products"
const read = async (s: Search) => ({ ...readQuery(await s), q: undefined })

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const w = await where(params)
  const query = await read(searchParams)
  return listingMeta(w, { tail, title: w.t.allProducts, facts: await factsFor(w, {}), page: query.page, filtered: isFiltered(query), translated: true })
}
export default async function AllProducts({ params, searchParams }: Props) {
  const w = await where(params), name = w.t.allProducts
  return <>
    <Breadcrumbs where={w} items={[{ name, tail }]} />
    <List facts={await listFacts(w, { kind: "all", name, tail, query: await read(searchParams) })} />
  </>
}
