import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { hasCustomers, ordersOf } from "@/auth/customer"
import { Area, OrderCard } from "@/auth/area"
import { CantCheck, customerPart, EarlierOrders } from "@/auth/parts"
import { signedIn } from "@/auth/session"
import { Icon } from "@/components"
import { one, type Params, type Search, where } from "@/lib/page"

const PER_PAGE = 20
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.yourOrders, robots: { index: false } }
}
export default async function Orders({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, t, path } = w
  if (!hasCustomers(shop)) notFound()
  const here = `${path}/account/orders`
  const s = await signedIn(w, here)
  if (s.state !== "active") return <CantCheck w={w} path={here} />
  const page = Math.min(Math.max(1, Math.floor(Number(one((await searchParams).page)) || 1)), 50)
  return <Area w={w} title={t.yourOrders} at="/orders">
    {await customerPart(w, () => ordersOf(shop, s.person, page, PER_PAGE), ({ orders, more }) => <>
      {orders.length === 0 && <div className="panel me-none"><Icon name="bulk" /><h2>{t.noOrders}</h2><p>{t.ordersNext}</p><p><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></p></div>}
      {orders.map((o) => <OrderCard key={o.id} w={w} o={o} />)}
      {(page > 1 || more) && <p className="row">{page > 1 && <Link href={`${here}?page=${page - 1}`} prefetch={false}>{t.prev}</Link>}{more && <Link href={`${here}?page=${page + 1}`} prefetch={false}>{t.nextPage}</Link>}</p>}
    </>)}
    <EarlierOrders w={w} />
  </Area>
}
