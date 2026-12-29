import Link from "next/link"
import type { HomeFacts } from "@/commerce/home"
import { Icon, Pending } from "@/components"
import { HomeArticles } from "@/components/articles"
import { Products } from "@/components/catalogue/product-card"
import { Banner, Banners, HomeWords, Promises } from "@/components/content"
import { partsOf } from "@/components/designs"
import { Shelf, Title } from "@/components/catalogue/shelf"
import { Lead as UsualLead, order } from "@/components/designs/home"
import type { Section } from "@/settings/content"

/** So many of the first categories get a row. */
const RAILS = 4

/** The usual home page: Market's, and that of a design without a theme of its own. */
export async function HomeView({ facts }: { facts: HomeFacts }) {
  const { w, region, canPay, selling, all, top, sets } = facts, { shop, lang, t, path } = w
  const { Lead, Categories, Newest, Shelves, Scene, many, kinds: most } = partsOf(shop)
  const newest = await facts.newest(top.length ? many : 24)
  const arranged = shop.content.home.length ? shop.content.home : order
  // Banners at the very top belong to the design's opening, so a design can put them beside something.
  const start = arranged[0], banner = start?.kind === "banner" || start?.kind === "banners" ? start : undefined
  const rest = banner ? arranged.slice(1) : arranged
  const kinds = top.slice(0, most)
  const { examples, counts } = await facts.faces(Categories ? kinds : []), rows = facts.rows(many)
  // One picture on a page may have priority. It is the opening's, or else the newest product's.
  const taken = Lead !== UsualLead || (banner && (banner.kind === "banner" ? [banner] : banner.banners).some((b) => b.picture))
  const full = selling && newest !== null && newest.count > 0
  // A design with its own Newest draws the rows right behind it in the same place.
  const from = rest.findIndex((p) => p.kind === "newest") + 1, stop = rest.findIndex((p, i) => i >= from && p.kind !== "category" && p.kind !== "collection")
  const joined = Newest && full && from ? rest.slice(from, stop < 0 ? undefined : stop) : []
  const parts = rest.filter((p) => !joined.includes(p))

  const Part = ({ part }: { part: Section }) => {
    switch (part.kind) {
      case "banner": return <Banner w={w} banner={part} />
      case "banners": {
        const [large, small, more] = part.banners, handle = large?.button?.to.match(/^\/categories\/([^/?#]+)$/)?.[1]
        const near = Scene && full && small && !more && handle ? rows?.ofPart({ kind: "category", handle, title: {} }) : undefined
        return Scene && near && selling && large && small ? <Scene w={w} banners={[large, small]} row={near} selling={selling} /> : <Banners w={w} part={part} />
      }
      case "promises": return <Promises w={w} part={part} />
      case "words": return <HomeWords w={w} part={part} />
      case "articles": return <HomeArticles w={w} part={part} Heading={Title} />
      case "categories": return Categories && top.length > 0 ? <Categories w={w} top={kinds} examples={examples} counts={counts} /> : top.length > 0 && <section aria-labelledby="kinds" className="section">
        <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
        <ul className="tiles">{top.slice(0, 8).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Icon name="next" /><Pending /></Link></li>)}</ul>
      </section>
      case "newest": return <>
        {full && Newest ? <Newest newest={newest.products} rows={joined.flatMap((p) => rows?.ofPart(p) ?? [])} selling={selling} first={!taken} /> : full ? <section aria-labelledby="newest" className="section">
          <header><Title id="newest">{t.newest}</Title><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></header>
          <Products list={newest.products} rail={top.length > 0} first={!taken} {...selling} />
        </section> : <div className="nothing"><p>{t.empty}</p></div>}
        {region && !canPay && <p className="panel">{t.noCheckout}</p>}
      </>
      case "shelves": return full && <Shelves rows={top.slice(0, RAILS).map((c) => rows!.ofCategory(c))} selling={selling} newest={newest.products} region={region ?? undefined} />
      case "category": case "collection": { const one = rows?.ofPart(part); return full && one && <Shelf row={one} selling={selling} Heading={Title} /> }
    }
  }
  return <>
    <Lead w={w} top={top} banner={banner} newest={full ? newest.products : []} brands={full ? newest.facets.brands : []} selling={selling} examples={examples} counts={counts} />
    {parts.map((part, i) => <Part key={i} part={part} />)}
    {!shop.content.home.length && <HomeArticles w={w} Heading={Title} />}
    {region && !canPay && !parts.some((p) => p.kind === "newest") && <p className="panel">{t.noCheckout}</p>}
  </>
}
