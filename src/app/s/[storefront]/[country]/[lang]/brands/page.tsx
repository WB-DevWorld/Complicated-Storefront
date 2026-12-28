import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Pending } from "@/components"
import { NewRow } from "@/components/catalogue/new-row"
import { ListFilter } from "@/components/list-filter"
import { type Brand, brands } from "@/lib/catalogue"
import { priceLists } from "@/lib/price-lists"
import { market } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import { seoText } from "@/text/seo"

const tail = "/brands"
/** From so many on, the brands stand under their first letters, with a box to find one. */
const MANY = 24
/** Accents don't matter, and names that begin with a number stand together. */
function letters(list: Brand[]) {
  const by = new Map<string, Brand[]>()
  for (const b of list) { const first = b.name.normalize("NFD").charAt(0).toUpperCase(), key = /\p{L}/u.test(first) ? first : "0–9"; by.set(key, [...(by.get(key) ?? []), b]) }
  return [...by].sort(([a], [b]) => a.localeCompare(b))
}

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
  const Names = ({ of }: { of: Brand[] }) => <ul className="brandlist">{of.map((b) => <li key={b.handle}><Link href={`${w.path}${tail}/${b.handle}`} prefetch={false}><span>{b.name}</span><small>{b.count}<span className="unseen"> {b.count === 1 ? w.t.product : w.t.products}</span></small><Pending /></Link></li>)}</ul>
  const groups = list.length > MANY ? letters(list) : []
  return <>
    <Breadcrumbs where={w} items={[{ name: title, tail }]} />
    <h1>{title}</h1>
    {priced && <p><Link className="button quiet" href={`${w.path}/prices`} prefetch={false}>{seoText(w.lang).priceLists}<Pending /></Link></p>}
    {groups.length ? <>
      <ListFilter list="makers" label={`${w.t.findIn} ${title}`} />
      <nav className="letters" aria-label={title}><ul>{groups.map(([key]) => <li key={key}><a href={`#letter-${key}`}>{key}</a></li>)}</ul></nav>
      <div id="makers">{groups.map(([key, of]) => <section key={key} id={`letter-${key}`}><h2>{key}</h2><Names of={of} /></section>)}</div>
    </> : <><Names of={list} /><NewRow w={w} /></>}
  </>
}
