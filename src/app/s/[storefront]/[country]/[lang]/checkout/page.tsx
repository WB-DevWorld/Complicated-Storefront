import type { Metadata } from "next"
import { addressFacts } from "@/commerce/checkout"
import { type Params, type Search, where } from "@/lib/page"
import { Step } from "./step"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: `${t.checkout}: ${t.address}`, robots: { index: false } }
}
export default async function Details({ params, searchParams }: { params: Params; searchParams: Search }) {
  return <Step facts={await addressFacts(params, searchParams)} />
}
