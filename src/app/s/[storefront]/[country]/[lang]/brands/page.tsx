import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Pending } from "@/components"
import { brands } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import { seoText } from "@/text/seo"

const tail = "/brands"

async function find(params: Params) {
  const w = await where(params), m = await market(w.shop, w.country)
  const list = m ? (await brands(w.shop, m.region)).brands : []
  if (!list.length) notFound()
  return { w, list, title: seoText(w.lang).brands }
}
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { w, title } = await find(params)
  return listingMeta(w, { tail, title, translated: true })
}
export default async function AllBrands({ params }: { params: Params }) {
  const { w, list, title } = await find(params)
  return <>
    <Breadcrumbs where={w} items={[{ name: title, tail }]} />
    <h1>{title}</h1>
    <ul className="subs">{list.map((b) => <li key={b.handle}><Link href={`${w.path}${tail}/${b.handle}`} prefetch={false}>{b.name} <small>({b.count})</small><Pending /></Link></li>)}</ul>
  </>
}
