import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { AboutList, factsFor } from "@/components/catalogue/about-list"
import { Listing } from "@/components/catalogue/listing"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { sellerAt, severalSellers } from "@/lib/all-stores"
import { ENOUGH } from "@/lib/catalogue"
import { type Search, where } from "@/lib/page"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import type { Seller } from "@/settings/all-stores"
import { fill } from "@/text/seo"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; seller: string }>; searchParams: Search }

/** `seller` is undefined when nobody can say just now who it is. */
async function find({ params, searchParams }: Props) {
  const w = await where(params), handle = (await params).seller
  if (!severalSellers(w.shop) || !/^[a-z0-9-]{1,60}$/.test(handle)) notFound()
  const seller = await sellerAt(w.shop, handle)
  if (seller === null) notFound()
  return { w, seller, tail: `/sellers/${handle}`, query: { ...readQuery(await searchParams), q: undefined } }
}
const scopeOf = (s: Seller) => ({ seller: { keys: [s.place, ...s.companies], own: s.own } })
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, seller, tail, query } = await find(props)
  if (!seller) return { title: w.t.sellerIs, robots: { index: false } }
  const facts = await factsFor(w, scopeOf(seller))
  return listingMeta(w, { tail, title: seller.name, page: query.page, filtered: isFiltered(query), empty: !facts || facts.count < ENOUGH, facts })
}
/** One seller in a shop where several businesses sell: who it is, since when, and what it sells here. */
export default async function SellerPage(props: Props) {
  const { w, seller, tail, query } = await find(props), { t, lang, path } = w
  if (!seller) return <><h1>{t.sellerIs}</h1><div className="nothing"><p role="status">{t.sellerSilent}</p><p><a className="button" href={`${path}/products`}>{t.products}</a></p></div></>
  const scope = scopeOf(seller), first = query.page === 1 && !isFiltered(query), since = new Date(seller.since).toLocaleDateString(lang, { month: "long", year: "numeric", timeZone: "UTC" })
  return <>
    <Breadcrumbs where={w} items={[{ name: seller.name, tail }]} />
    <h1>{seller.name}</h1>
    <p className="soft">{seller.own ? t.sellerOwn : fill(t.sellerSince, { date: since })}</p>
    {first && <AboutList w={w} scope={scope} />}
    <Listing w={w} tail={tail} title={seller.name} query={query} scope={scope} />
  </>
}
