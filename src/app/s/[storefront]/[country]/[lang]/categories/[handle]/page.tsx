import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Pending } from "@/components"
import { Description } from "@/components/catalogue/description"
import { Listing } from "@/components/catalogue/listing"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { trail, tree } from "@/components/catalogue/tree"
import { partsOf } from "@/components/designs"
import { branch, categories, firstOfEach, inUse } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Search, where } from "@/lib/page"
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
  return { w, steps, category, ids: branch(all, category.id), tail: tailOf(category.handle), query: { ...readQuery(await searchParams), q: undefined } }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, category, tail, query } = await find(props)
  const m = await market(w.shop, w.country)
  return listingMeta(w, { tail, title: category.name, description: category.description, page: query.page, filtered: isFiltered(query), empty: !m || !(await inUse(w.shop, m.region)).categories.has(category.id) })
}
export default async function CategoryPage(props: Props) {
  const { w, steps, category, ids, tail, query } = await find(props)
  const { t, path } = w, { Title } = partsOf(w.shop)
  const m = Title && await market(w.shop, w.country)
  const example = m ? (await firstOfEach(w.shop, m.region, [{ id: category.id, categoryIds: ids }])).get(category.id) : undefined
  return <>
    <Breadcrumbs where={w} items={steps.map((c) => ({ name: c.name, tail: tailOf(c.handle) }))} />
    {Title ? <Title w={w} title={category.name} example={example} /> : <h1>{category.name}</h1>}
    {category.description && query.page === 1 && <div className="intro"><Description source={category.description} /></div>}
    {category.children.length > 0 && <ul className="subs">{category.children.map((c) => <li key={c.id}><Link href={path + tailOf(c.handle)} prefetch={false}>{c.name}<Pending /></Link></li>)}</ul>}
    <Listing w={w} tail={tail} title={category.name} query={query} scope={{ categoryIds: ids }} />
  </>
}
