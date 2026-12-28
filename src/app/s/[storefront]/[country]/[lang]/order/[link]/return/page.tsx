import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { ReturnRequest } from "@/components/returns"
import { followedOrder } from "@/lib/medusa"
import { openOrder, stillOpen } from "@/lib/order-link"
import { partsOf } from "@/lib/order-parts"
import { one, type Params, type Search, where } from "@/lib/page"
import { takesReturns } from "@/lib/returns"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.returnTitle, robots: { index: false, follow: false } }
}
/** For whoever has an order's private link. Like the order's page, it says nothing about the person. */
export default async function Return({ params, searchParams }: { params: Promise<{ storefront: string; country: string; lang: string; link: string }>; searchParams: Search }) {
  const w = await where(params), { link } = await params, here = `${w.path}/order/${link}`
  if (!takesReturns(w.shop)) notFound()
  const id = openOrder(w.shop, link), o = id ? await followedOrder(w.shop, id) : null
  // The order's page says it for every reason.
  if (!o || !stillOpen(o.created_at)) redirect(`${w.url}/order/${encodeURIComponent(link)}`)
  const { sent, error, part, again } = await searchParams, seller = one(part) ? (await partsOf(w.shop, o))?.find((p) => p.known?.id === one(part)) : undefined
  return <ReturnRequest w={w} o={o} here={here} sent={one(sent)} error={one(error)} part={seller} again={one(again)} />
}
