import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Blocks, pageOf } from "@/components/content"
import { type Params, where } from "@/lib/page"
import { listingMeta } from "@/seo/metadata"

/** A page the shop's staff wrote, such as delivery or returns. */
type Props = { params: Promise<Awaited<Params> & { name: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = await where(params), { name } = await params, page = pageOf(w, name)
  if (!page) notFound()
  return listingMeta(w, { tail: `/pages/${name}`, title: page.title, description: page.description, translated: page.everywhere })
}
export default async function ShopPage({ params }: Props) {
  const w = await where(params), page = pageOf(w, (await params).name)
  if (!page) notFound()
  return <article className="written" lang={page.foreign}><h1>{page.title}</h1><Blocks w={w} blocks={page.body} /></article>
}
