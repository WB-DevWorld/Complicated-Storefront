import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Pending } from "@/components"
import { market } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"
import { type PriceList, priceLists } from "@/lib/price-lists"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import { fill, seoText } from "@/text/seo"
import { countryName } from "@/lib/countries"

const tail = "/prices"

async function find(params: Params) {
  const w = await where(params), m = await market(w.shop, w.country)
  const list = m ? [...(await priceLists(w.shop, m.region)).values()] : []
  if (!list.length) notFound()
  return { w, list, title: seoText(w.lang).priceLists, about: fill(seoText(w.lang).priceListsAbout, { country: countryName(w.country, w.lang) }) }
}
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { w, title, about } = await find(params)
  return listingMeta(w, { tail, title, description: about, translated: true })
}
/** Every price list there is today. Those by size are a step further, on their category's list. */
export default async function AllPriceLists({ params }: { params: Params }) {
  const { w, list, title, about } = await find(params)
  const Part = ({ name, some }: { name: string; some: PriceList[] }) => some.length > 0 && <section className="section"><h2>{name}</h2>
    <ul className="namelist">{[...some].sort((a, b) => a.name.localeCompare(b.name)).map((l) => <li key={l.path}><Link href={`${w.path}${tail}/${l.path}`} prefetch={false}>{l.name} <small>({l.count})</small><Pending /></Link></li>)}</ul></section>
  return <>
    <Breadcrumbs where={w} items={[{ name: title, tail }]} />
    <h1>{title}</h1>
    <p>{about}</p>
    <Part name={w.t.categories} some={list.filter((l) => l.category && !l.brand && !l.size)} />
    <Part name={seoText(w.lang).brands} some={list.filter((l) => l.brand && !l.category)} />
  </>
}
