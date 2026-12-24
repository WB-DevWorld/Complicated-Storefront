import type { Metadata } from "next"
import Link from "next/link"
import { Listing } from "@/components/catalogue/listing"
import { readQuery } from "@/components/catalogue/query"
import { tree } from "@/components/catalogue/tree"
import { categories } from "@/lib/catalogue"
import { type Params, type Search, where } from "@/lib/page"

type Props = { params: Params; searchParams: Search }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { t } = await where(params)
  const { q } = readQuery(await searchParams)
  return { title: q ? `${t.searchFor} ${q}` : t.search, robots: { index: false, follow: true } }
}
export default async function SearchPage({ params, searchParams }: Props) {
  const w = await where(params)
  const { shop, t, path } = w
  const query = readQuery(await searchParams)
  if (!query.q) return <><h1>{t.search}</h1><Kinds /></>
  return <>
    <h1>{t.searchFor} “{query.q}”</h1>
    <Listing w={w} here={`${path}/search`} query={query} nothing={<div className="nothing"><h2>{t.noneFor} “{query.q}”</h2><p>{t.tryThis}</p><Kinds /></div>} />
  </>

  async function Kinds() {
    const top = tree(await categories(shop))
    return <p className="row">{top.slice(0, 8).map((c) => <Link key={c.id} className="button quiet" href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link>)}
      <Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></p>
  }
}
