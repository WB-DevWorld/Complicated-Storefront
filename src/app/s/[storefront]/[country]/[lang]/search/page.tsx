import type { Metadata } from "next"
import Link from "next/link"
import { listFacts, mainKinds } from "@/commerce/list"
import { FoundTexts } from "@/components/articles"
import { MainKinds } from "@/components/catalogue/list-view"
import { NewRow } from "@/components/catalogue/new-row"
import { isNarrowed, readQuery } from "@/components/catalogue/query"
import { searchesAll } from "@/lib/all-stores"
import { neighbours } from "@/lib/neighbours"
import { type Params, type Search, where } from "@/lib/page"
import { countSearch } from "@/measure/tally"
import { searchMeta } from "@/seo/metadata"
import { List } from "../list"
import { themePartsOf } from "@/themes/parts"

type Props = { params: Params; searchParams: Search }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const w = await where(params)
  const { q } = readQuery(await searchParams)
  return searchMeta(w, q ? `${w.t.searchFor} ${q}` : w.t.search)
}
export default async function SearchPage({ params, searchParams }: Props) {
  const w = await where(params), { shop, t, path } = w
  const query = readQuery(await searchParams), { Shelf } = await themePartsOf(shop)
  if (!query.q) return <><h1>{t.search}</h1>{Shelf ? <Shelf w={w} /> : <MainKinds w={w} list={await mainKinds(w)} />}<NewRow w={w} /></>
  const facts = await listFacts(w, { kind: "search", name: `${t.searchFor} “${query.q}”`, tail: "/search", query })
  if (facts.found && query.page === 1 && !isNarrowed(query)) await countSearch(w, `${path}/search`, query.q, facts.found.count)
  return <List facts={facts}>
    {searchesAll(shop) && neighbours(w).length > 0 && <p><Link className="button quiet" rel="nofollow" prefetch={false} href={`${path}/shops/search?${new URLSearchParams({ q: query.q })}`}>{t.allAlso}</Link></p>}
    {query.page === 1 && <FoundTexts w={w} q={query.q} />}
  </List>
}
