import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ReadAbout } from "@/components/articles"
import { Description } from "@/components/catalogue/description"
import { AboutList, ByBrand, factsFor, PriceLink, pricesFor } from "@/components/catalogue/about-list"
import { ListPage } from "@/components/catalogue/list-page"
import { Listing } from "@/components/catalogue/listing"
import { kindsNear, Subs } from "@/components/catalogue/near"
import { isFiltered, readQuery } from "@/components/catalogue/query"
import { trail, tree } from "@/components/catalogue/tree"
import { partsOf } from "@/components/designs"
import { branch, brands, categories, firstOfEach, inUse } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Search, where } from "@/lib/page"
import { listWords } from "@/seo/lists"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }

const tailOf = (handle: string) => `/categories/${encodeURIComponent(handle)}`

async function find({ params, searchParams }: Props) {
  const w = await where(params)
  const all = await categories(w.shop)
  const steps = trail(tree(all), decodeURIComponent((await params).handle))
  const category = steps.at(-1)
  if (!category) notFound()
  return { w, steps, category, scope: { categoryIds: branch(all, category.id) }, own: listWords(w.shop, "category", category.handle, w.lang), tail: tailOf(category.handle), query: { ...readQuery(await searchParams), q: undefined } }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, category, tail, query, scope, own } = await find(props)
  const m = await market(w.shop, w.country)
  return listingMeta(w, { tail, title: category.name, description: category.description, own, facts: await factsFor(w, scope), as: (await pricesFor(w, encodeURIComponent(category.handle))) && "shop", page: query.page, filtered: isFiltered(query), empty: !m || !(await inUse(w.shop, m.region)).categories.has(category.id) })
}
export default async function CategoryPage(props: Props) {
  const { w, steps, category, scope, own, tail, query } = await find(props)
  const above = steps.at(-2), first = query.page === 1 && !isFiltered(query)
  const { CategoryTop } = partsOf(w.shop), selling = first || CategoryTop ? await market(w.shop, w.country) : null, m = first ? selling : null
  const example = CategoryTop && selling ? (await firstOfEach(w.shop, selling.region, [{ id: category.id, ...scope }])).get(category.id) : undefined
  const about = m && <><AboutList w={w} scope={scope} /><PriceLink w={w} path={encodeURIComponent(category.handle)} /><ByBrand w={w} tail={tail} title={category.name} brands={(await brands(w.shop, m.region)).inCategory.get(category.id) ?? []} /></>
  return <>
    <Breadcrumbs where={w} items={steps.map((c) => ({ name: c.name, tail: tailOf(c.handle) }))} />
    <ListPage w={w} name={category.name} about={about} below={<Subs w={w} below={category.children} />}
      top={CategoryTop && <CategoryTop w={w} handle={category.handle} title={category.name} example={example} up={above ? { name: above.name, tail: tailOf(above.handle) } : { name: w.t.allCategories, tail: "/categories" }} />}
      intro={own.intro && query.page === 1 ? <div className="intro"><p>{own.intro}</p></div> : category.description && query.page === 1 && <div className="intro"><Description source={category.description} /></div>}>
      <Listing w={w} tail={tail} title={category.name} heading={category.name} query={query} scope={scope} near={await kindsNear(w, category.handle)} />
    </ListPage>
    {first && <ReadAbout w={w} to={`/categories/${category.handle}`} />}
  </>
}
