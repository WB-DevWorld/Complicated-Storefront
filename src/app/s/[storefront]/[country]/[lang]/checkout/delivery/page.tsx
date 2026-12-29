import type { Metadata } from "next"
import { deliveryFacts } from "@/commerce/checkout"
import { type Params, type Search, where } from "@/lib/page"
import { Step } from "../step"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: `${t.checkout}: ${t.delivery}`, robots: { index: false } }
}
export default async function DeliveryPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return <Step facts={await deliveryFacts(params, searchParams)} />
}
