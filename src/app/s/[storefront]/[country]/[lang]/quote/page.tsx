import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { hasCustomers } from "@/auth/customer"
import { session } from "@/auth/session"
import { Notice } from "@/components"
import { Away } from "@/components/away"
import { QuoteForm } from "@/components/quote"
import { market } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { draftOf, quotesTo, sentAs, wanted } from "@/lib/quotes"
import { readShared } from "@/lib/shared-basket"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.quoteTitle, robots: { index: false, follow: false } }
}
/** Asking for a price, also in a country where nobody can pay online. Opening the page tells nobody anything. */
export default async function Quote({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, country, t, path } = w, asked = await searchParams
  if (!quotesTo(shop)) notFound()
  const reference = sentAs(shop, one(asked.sent)), error = one(asked.error)
  if (reference) return <div className="panel" role="status"><h1>{t.quoteSent}</h1><p>{t.quoteReference}: <strong>{reference}</strong></p><p>{t.quoteSentBody}</p><p><Link className="button" href={path}>{t.keepShopping}</Link></p></div>
  const goods = readShared(one(asked.p)), m = await market(shop, country)
  if (!m) return <><h1>{t.quoteTitle}</h1><Away w={w} /></>
  const { list, gone } = goods ? await wanted(w, m.region, goods) : { list: [], gone: 0 }
  if (!list.length) return <><h1>{t.quoteTitle}</h1><Notice t={t} code={error} /><div className="panel"><h2>{t.quoteNone}</h2><p>{t.quoteNoneBody}</p><p className="row"><Link className="button" href={`${path}/quick-order`} prefetch={false}>{t.quickOrder}</Link><Link href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></p></div></>
  const [draft, s] = await Promise.all([draftOf(shop), hasCustomers(shop) ? session(shop) : null]), person = s?.state === "active" ? s.person : null
  return <QuoteForm w={w} currency={m.region.currency_code} list={list} gone={gone} error={error} draft={draft} known={{ name: person?.name ?? undefined, email: person?.email ?? undefined }} />
}
