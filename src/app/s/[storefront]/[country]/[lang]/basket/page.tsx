import type { Metadata } from "next"
import { basketFacts } from "@/commerce/basket"
import { BasketView } from "@/components/basket/basket-view"
import { type Params, type Search, where } from "@/lib/page"
import { themeOf } from "@/themes/registry"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: t.basket, robots: { index: false } }
}
export default async function Basket({ params, searchParams }: { params: Params; searchParams: Search }) {
  const facts = await basketFacts(params, searchParams), theme = await themeOf(facts.w.shop)
  return theme?.Basket ? <theme.Basket facts={facts} settings={theme.values} /> : <BasketView facts={facts} />
}
