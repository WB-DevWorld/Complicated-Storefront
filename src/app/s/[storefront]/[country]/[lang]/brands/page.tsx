import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Pending } from "@/components"
import { brands } from "@/lib/catalogue"
import { priceLists } from "@/lib/price-lists"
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
  return { w, list, priced: (await priceLists(w.shop, m!.region)).size > 0, title: seoText(w.lang).brands }
}
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { w, title } = await find(params)
  return listingMeta(w, { tail, title, translated: true })
}
export default async function AllBrands({ params }: { params: Params }) {
  const { w, list, priced, title } = await find(params)
  return <>
    <Breadcrumbs where={w} items={[{ name: title, tail }]} />
    <h1>{title}</h1>
    {priced && <p><Link className="button quiet" href={`${w.path}/prices`} prefetch={false}>{seoText(w.lang).priceLists}<Pending /></Link></p>}
    <ul className="namelist">{list.map((b) => <li key={b.handle}><Link href={`${w.path}${tail}/${b.handle}`} prefetch={false}>{b.name} <small>({b.count})</small><Pending /></Link></li>)}</ul>
  </>
}
