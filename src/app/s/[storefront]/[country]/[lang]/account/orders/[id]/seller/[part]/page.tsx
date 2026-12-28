import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { hasCustomers, orderOf } from "@/auth/customer"
import { CantCheck, customerPart } from "@/auth/parts"
import { signedIn } from "@/auth/session"
import { SellerPage } from "@/components/order-sellers"
import { one, type Params, type Search, where } from "@/lib/page"
import { sellersIn } from "@/lib/sellers"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.soldBySeller, robots: { index: false } }
}
/** One seller's part of the customer's own order: a dispute about it, and rating the seller. */
export default async function Seller({ params, searchParams }: { params: Promise<{ storefront: string; country: string; lang: string; id: string; part: string }>; searchParams: Search }) {
  const w = await where(params), { id, part } = await params, order = `${w.path}/account/orders/${id}`, here = `${order}/seller/${part}`
  if (!hasCustomers(w.shop) || !/^\w{1,80}$/.test(id) || !/^prt_[0-9a-f-]{36}$/.test(part)) notFound()
  const s = await signedIn(w, here), { error } = await searchParams
  if (s.state !== "active") return <CantCheck w={w} path={here} />
  return customerPart(w, async () => { const o = await orderOf(w.shop, s.person, id); return o && sellersIn(w.shop, o).catch(() => "away" as const) }, (parts) => {
    if (parts === "away") return <><h1>{w.t.soldBySeller}</h1><p className="panel" role="alert">{w.t.sellerAway}</p></>
    const p = parts?.find((x) => x.part === part)
    if (!p) notFound()
    return <SellerPage w={w} p={p} here={order} act={`${here}/send`} error={one(error)} />
  })
}
