import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Pending } from "@/components"
import { tree } from "@/components/catalogue/tree"
import { branch, brands, categories, countOfEach, firstOfEach } from "@/lib/catalogue"
import { priceLists } from "@/lib/price-lists"
import { market } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"
import { listingMeta } from "@/seo/metadata"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { Breadcrumbs } from "@/seo/structured"
import { designText } from "@/text/designs"
import { seoText } from "@/text/seo"

const tail = "/categories"
/** So many of the categories below each stand here. Its own page has them all. */
const BELOW = 6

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
  const groups = top.map((c) => ({ id: c.id, categoryIds: branch(all, c.id) }))
  const [examples, counts] = m ? await Promise.all([firstOfEach(shop, m.region, groups, true), countOfEach(shop, m.region, groups)]) : [new Map(), new Map<string, number>()]
  // One without products leads nowhere, unless none has any yet.
  const shown = [...counts.values()].some(Boolean) ? top.filter((c) => counts.get(c.id)) : top
  return <>
    <Breadcrumbs where={w} items={[{ name: t.allCategories, tail }]} />
    <h1>{t.allCategories}</h1>
    <p className="further"><Link className="button quiet" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link>{made > 0 && <> <Link className="button quiet" href={`${path}/brands`} prefetch={false}>{seoText(w.lang).brands}<Pending /></Link></>}{priced > 0 && <> <Link className="button quiet" href={`${path}/prices`} prefetch={false}>{seoText(w.lang).priceLists}<Pending /></Link></>}</p>
    <div className="grid kinds">{shown.map((c) => <section className="panel" key={c.id}>
      <h2><Link href={`${path}/categories/${c.handle}`} prefetch={false}><Picture picture={pictureFor(shop, w.lang, "category", c.handle, examples.get(c.id))} alt="" sizes="6rem" /><span>{c.name}{counts.get(c.id) ? <small>{designText(w.lang).products(counts.get(c.id)!)}</small> : null}</span><Pending /></Link></h2>
      {c.children.length > 0 && <ul>{c.children.slice(0, BELOW).map((x) => <li key={x.id}><Link href={`${path}/categories/${x.handle}`} prefetch={false}>{x.name}<Pending /></Link></li>)}
        {c.children.length > BELOW && <li><Link className="rest" href={`${path}/categories/${c.handle}`} prefetch={false}>{t.seeAll}<span className="unseen">: {c.name}</span><Pending /></Link></li>}</ul>}
    </section>)}</div>
  </>
}
