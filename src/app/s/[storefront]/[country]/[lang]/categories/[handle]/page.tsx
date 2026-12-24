import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Pending } from "@/components"
import { Description } from "@/components/catalogue/description"
import { AboutList, ByBrand, factsFor } from "@/components/catalogue/about-list"
import { Listing } from "@/components/catalogue/listing"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { trail, tree } from "@/components/catalogue/tree"
import { partsOf } from "@/components/designs"
import { branch, brands, categories, firstOfEach, inUse } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Search, where } from "@/lib/page"
import { listWords } from "@/seo/lists"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"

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
  return listingMeta(w, { tail, title: category.name, description: category.description, own, facts: await factsFor(w, scope), page: query.page, filtered: isFiltered(query), empty: !m || !(await inUse(w.shop, m.region)).categories.has(category.id) })
}
export default async function CategoryPage(props: Props) {
  const { w, steps, category, scope, own, tail, query } = await find(props)
  const { path } = w, above = steps.at(-2), first = query.page === 1 && !isFiltered(query)
  const { Title } = partsOf(w.shop), selling = first || Title ? await market(w.shop, w.country) : null, m = first ? selling : null
  const example = Title && selling ? (await firstOfEach(w.shop, selling.region, [{ id: category.id, ...scope }])).get(category.id) : undefined
  return <>
    <Breadcrumbs where={w} items={steps.map((c) => ({ name: c.name, tail: tailOf(c.handle) }))} />
    {Title ? <Title w={w} title={category.name} example={example} up={above ? { name: above.name, tail: tailOf(above.handle) } : { name: w.t.allCategories, tail: "/categories" }} /> : <h1>{category.name}</h1>}
    {own.intro && query.page === 1 ? <div className="intro"><p>{own.intro}</p></div> : category.description && query.page === 1 && <div className="intro"><Description source={category.description} /></div>}
    {category.children.length > 0 && <ul className="subs">{category.children.map((c) => <li key={c.id}><Link href={path + tailOf(c.handle)} prefetch={false}>{c.name}<Pending /></Link></li>)}</ul>}
    {m && <AboutList w={w} scope={scope} />}
    {m && <ByBrand w={w} tail={tail} title={category.name} brands={(await brands(w.shop, m.region)).inCategory.get(category.id) ?? []} />}
    <Listing w={w} tail={tail} title={category.name} query={query} scope={scope} />
  </>
}
