import Link from "next/link"
import { Suspense } from "react"
import { listing } from "@/lib/catalogue"
import type { Region } from "@/lib/medusa"
import { Pending } from "../pending"
import { Products, type Selling, WaitingRail } from "./product-card"

export const RAIL = 6
export type Row = { name: string; to: string; ask: { categoryIds?: string[]; collectionId?: string }; region: Region; selling: Selling }
/** One row of products. It comes after the rest of the page, and not at all with fewer than two. */
export function Shelf(row: Row) {
  return <Suspense fallback={<section className="section"><header><h2>{row.name}</h2></header><WaitingRail /></section>}><Filled {...row} /></Suspense>
}
async function Filled({ name, to, ask, region, selling }: Row) {
  const { w } = selling
  const { products } = await listing(w.shop, region, { ...ask, filters: { inStock: true }, sort: "newest", limit: RAIL, offset: 0 })
  return products.length < 2 ? null : <section className="section" aria-label={name}>
    <header><h2>{name}</h2><Link href={w.path + to} prefetch={false}>{w.t.seeAll}<span className="unseen">: {name}</span><Pending /></Link></header>
    <Products list={products} rail {...selling} />
  </section>
}
