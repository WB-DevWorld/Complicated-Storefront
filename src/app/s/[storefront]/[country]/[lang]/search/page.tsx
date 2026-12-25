import type { Metadata } from "next"
import { listFacts, mainKinds } from "@/commerce/list"
import { MainKinds } from "@/components/catalogue/list-view"
import { NewRow } from "@/components/catalogue/new-row"
import { isNarrowed, readQuery } from "@/components/catalogue/query"
import { type Params, type Search, where } from "@/lib/page"
import { countSearch } from "@/measure/tally"
import { searchMeta } from "@/seo/metadata"
import { List } from "../list"

type Props = { params: Params; searchParams: Search }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const w = await where(params)
  const { q } = readQuery(await searchParams)
  return searchMeta(w, q ? `${w.t.searchFor} ${q}` : w.t.search)
}
export default async function SearchPage({ params, searchParams }: Props) {
  const w = await where(params), { t, path } = w
  const query = readQuery(await searchParams)
  if (!query.q) return <><h1>{t.search}</h1><MainKinds w={w} list={await mainKinds(w)} /><NewRow w={w} /></>
  const facts = await listFacts(w, { kind: "search", name: `${t.searchFor} “${query.q}”`, tail: "/search", query })
  if (facts.found && query.page === 1 && !isNarrowed(query)) await countSearch(w, `${path}/search`, query.q, facts.found.count)
  return <List facts={facts} />
}
