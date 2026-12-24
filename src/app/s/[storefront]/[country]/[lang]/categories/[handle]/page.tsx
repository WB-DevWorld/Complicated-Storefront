import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Pending } from "@/components"
import { Description } from "@/components/catalogue/description"
import { narrowMetadata } from "@/components/catalogue/list-metadata"
import { Listing } from "@/components/catalogue/listing"
import { readQuery } from "@/components/catalogue/query"
import { Trail } from "@/components/catalogue/trail"
import { trail, tree } from "@/components/catalogue/tree"
import { branch, categories } from "@/lib/catalogue"
import { type Search, where } from "@/lib/page"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }

async function find({ params, searchParams }: Props) {
  const w = await where(params)
  const all = await categories(w.shop)
  const steps = trail(tree(all), decodeURIComponent((await params).handle))
  const category = steps.at(-1)
  if (!category) notFound()
  return { w, steps, category, ids: branch(all, category.id), tail: `/categories/${encodeURIComponent(category.handle)}`, query: { ...readQuery(await searchParams), q: undefined } }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, category, tail, query } = await find(props)
  return narrowMetadata(w, tail, category.name, query, category.description)
}
export default async function CategoryPage(props: Props) {
  const { w, steps, category, ids, tail, query } = await find(props)
  const { t, path } = w
  const to = (handle: string) => `${path}/categories/${encodeURIComponent(handle)}`
  return <>
    <Trail label={t.youAreHere} steps={[{ name: t.home, href: path }, ...steps.slice(0, -1).map((c) => ({ name: c.name, href: to(c.handle) })), { name: category.name }]} />
    <h1>{category.name}</h1>
    {category.description && query.page === 1 && <div className="intro"><Description source={category.description} /></div>}
    {category.children.length > 0 && <ul className="subs">{category.children.map((c) => <li key={c.id}><Link href={to(c.handle)} prefetch={false}>{c.name}<Pending /></Link></li>)}</ul>}
    <Listing w={w} here={path + tail} query={query} scope={{ categoryIds: ids }} />
  </>
}
