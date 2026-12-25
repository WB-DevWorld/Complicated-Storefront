import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { homeFacts } from "@/commerce/home"
import { Away } from "@/components/away"
import { HomeView } from "@/components/home-view"
import { one, type Params, type Search, where } from "@/lib/page"
import { homeMeta } from "@/seo/metadata"
import { ShopData } from "@/seo/structured"
import { themeOf } from "@/themes/registry"

type Props = { params: Params; searchParams: Search }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return homeMeta(await where(params))
}

export default async function Home({ params, searchParams }: Props) {
  const w = await where(params)
  // Searches had this address before they had a page of their own.
  const { q: asked, page } = await searchParams
  const q = one(asked)
  if (q) redirect(`${w.url}/search?${new URLSearchParams({ q })}`)
  // Nor does this page have numbered ones: /products does.
  if (page !== undefined && one(page) !== "1") notFound()
  const [facts, theme] = await Promise.all([homeFacts(w), themeOf(w.shop)])
  return <>
    <ShopData where={w} />
    {!facts.region ? <Away w={w} heading /> : theme?.Home ? <theme.Home facts={facts} settings={theme.values} /> : <HomeView facts={facts} />}
  </>
}
