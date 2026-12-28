import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ReadAbout } from "@/components/articles"
import { factsFor, listFacts, pricesFor } from "@/commerce/list"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { trail, tree } from "@/components/catalogue/tree"
import { branch, categories, inUse } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Search, where } from "@/lib/page"
import { listWords } from "@/seo/lists"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import { List } from "../../list"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }

const tailOf = (handle: string) => `/categories/${encodeURIComponent(handle)}`

async function find({ params, searchParams }: Props) {
  const w = await where(params)
  const all = await categories(w.shop)
  const steps = trail(tree(all), decodeURIComponent((await params).handle))
  const category = steps.at(-1)
  if (!category) notFound()
  return { w, steps, category, scope: { categoryIds: branch(all, category.id) }, own: listWords(w.shop, "category", category.handle, w.lang), tail: tailOf(category.handle), query: { ...readQuery(await searchParams), q: undefined } }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, category, tail, query, scope, own } = await find(props)
  const m = await market(w.shop, w.country)
  return listingMeta(w, { tail, title: category.name, description: category.description, own, facts: await factsFor(w, scope), as: (await pricesFor(w, encodeURIComponent(category.handle))) && "shop", page: query.page, filtered: isFiltered(query), empty: !m || !(await inUse(w.shop, m.region)).categories.has(category.id) })
}
export default async function CategoryPage(props: Props) {
  const { w, steps, category, scope, own, tail, query } = await find(props), above = steps.at(-2)
  return <>
    <Breadcrumbs where={w} items={steps.map((c) => ({ name: c.name, tail: tailOf(c.handle) }))} />
    <List facts={await listFacts(w, { kind: "category", name: category.name, tail, query, scope, category, prices: encodeURIComponent(category.handle),
      up: above ? { name: above.name, tail: tailOf(above.handle) } : { name: w.t.allCategories, tail: "/categories" },
      ...(query.page === 1 ? { intro: own.intro, description: category.description } : {}) })} />
    {query.page === 1 && !isFiltered(query) && <ReadAbout w={w} to={`/categories/${category.handle}`} />}
  </>
}
