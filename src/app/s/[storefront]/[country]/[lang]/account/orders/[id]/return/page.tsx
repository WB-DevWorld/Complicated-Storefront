import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { hasCustomers, orderOf } from "@/auth/customer"
import { CantCheck, customerPart } from "@/auth/parts"
import { signedIn } from "@/auth/session"
import { ReturnRequest } from "@/components/returns"
import { partsOf } from "@/lib/order-parts"
import { one, type Params, type Search, where } from "@/lib/page"
import { takesReturns } from "@/lib/returns"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.returnTitle, robots: { index: false } }
}
export default async function Return({ params, searchParams }: { params: Promise<{ storefront: string; country: string; lang: string; id: string }>; searchParams: Search }) {
  const w = await where(params), { id } = await params, here = `${w.path}/account/orders/${id}`
  if (!hasCustomers(w.shop) || !takesReturns(w.shop) || !/^\w{1,80}$/.test(id)) notFound()
  const s = await signedIn(w, `${here}/return`), { sent, error, part, again } = await searchParams
  if (s.state !== "active") return <CantCheck w={w} path={`${here}/return`} />
  return customerPart(w, async () => { const o = await orderOf(w.shop, s.person, id); return o && { o, seller: one(part) ? (await partsOf(w.shop, o))?.find((p) => p.known?.id === one(part)) : undefined } }, (got) => {
    if (!got) notFound()
    const { o, seller } = got
    return <ReturnRequest w={w} o={o} here={here} sent={one(sent)} error={one(error)} part={seller} again={one(again)} />
  })
}
