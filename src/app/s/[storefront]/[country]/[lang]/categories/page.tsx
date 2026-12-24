import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Pending } from "@/components"
import { tree } from "@/components/catalogue/tree"
import { brands, categories } from "@/lib/catalogue"
import { priceLists } from "@/lib/price-lists"
import { market } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import { seoText } from "@/text/seo"

const tail = "/categories"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const w = await where(params)
  return listingMeta(w, { tail, title: w.t.allCategories, translated: true })
}
export default async function AllCategories({ params }: { params: Params }) {
  const w = await where(params)
  const { shop, t, path, url } = w
  const [all, m] = await Promise.all([categories(shop), market(shop, w.country)])
  const top = tree(all), made = m ? (await brands(shop, m.region)).brands.length : 0, priced = m ? (await priceLists(shop, m.region)).size : 0
  // Products can arrive before anybody has sorted them.
  if (!top.length) redirect(`${url}/products`)
  return <>
    <Breadcrumbs where={w} items={[{ name: t.allCategories, tail }]} />
    <h1>{t.allCategories}</h1>
    <p><Link className="button quiet" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link>{made > 0 && <> <Link className="button quiet" href={`${path}/brands`} prefetch={false}>{seoText(w.lang).brands}<Pending /></Link></>}{priced > 0 && <> <Link className="button quiet" href={`${path}/prices`} prefetch={false}>{seoText(w.lang).priceLists}<Pending /></Link></>}</p>
    <div className="grid kinds">{top.map((c) => <section className="panel" key={c.id}>
      <h2><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link></h2>
      {c.children.length > 0 && <ul>{c.children.map((x) => <li key={x.id}><Link href={`${path}/categories/${x.handle}`} prefetch={false}>{x.name}<Pending /></Link></li>)}</ul>}
    </section>)}</div>
  </>
}
