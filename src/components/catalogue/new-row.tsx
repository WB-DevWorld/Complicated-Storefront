import Link from "next/link"
import { Suspense } from "react"
import { listing } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { Pending } from "../pending"
import { Products, WaitingRail } from "./product-card"

type Props = { w: ReturnType<typeof place>; /** A product that is on the page already. */ but?: string }
const MOST = 10

/** The newest products that can be bought, for a page that would otherwise end with nothing to look at. It comes after the page, and never costs it. */
export function NewRow(props: Props) {
  return <Suspense fallback={<section className="section"><header><h2>{props.w.t.newest}</h2></header><WaitingRail /></section>}><Row {...props} /></Suspense>
}
async function Row({ w, but }: Props) {
  const { shop, t, path } = w, [m, rates] = await Promise.all([market(shop, w.country), ratesFor(shop)])
  const found = m && (await listing(shop, m.region, { sort: "newest", filters: { inStock: true }, limit: MOST + 1, offset: 0 }).catch(() => null))
  const list = found?.products.filter((p) => p.id !== but).slice(0, MOST) ?? []
  return m && list.length > 0 ? <section className="section" aria-label={t.newest}>
    <header><h2>{t.newest}</h2><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></header>
    <Products list={list} rail w={w} currency={m.region.currency_code} rates={rates} />
  </section> : null
}
