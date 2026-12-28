import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import type { ListPageFacts } from "@/commerce/list"
import { ListView } from "@/components/catalogue/list-view"
import { PER_PAGE } from "@/components/catalogue/query"
import { ListingData } from "@/seo/structured"
import { themeOf } from "@/themes/registry"

/** The body of every page with a list of products: what search engines read, and the theme's page or the usual one. */
export async function List({ facts, children }: { facts: ListPageFacts; /** What the shop has besides products, right after them. */ children?: ReactNode }) {
  const { w, tail, name, found } = facts
  // A page past the end doesn't exist, and must say so to search engines.
  if (found && found.page > found.last) notFound()
  const theme = await themeOf(w.shop)
  return <>
    {found && facts.plain && <ListingData where={w} tail={tail} title={name} products={found.products} start={(found.page - 1) * PER_PAGE + 1} />}
    {/* Where the shop sells nothing, the usual page says where it does. */}
    {found && theme?.List ? <><theme.List facts={{ ...facts, found }} settings={theme.values} />{children}</> : <ListView facts={facts}>{children}</ListView>}
  </>
}
