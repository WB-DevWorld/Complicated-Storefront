import Link from "next/link"
import { type Row, rowsOf } from "@/commerce/home"
import { menuCategories, tree } from "@/components/catalogue/tree"
import { collections } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import type { Section } from "@/settings/content"
import { themePartsOf } from "@/themes/parts"
import { HomeArticles } from "./articles"
import { Banner, Banners, HomeWords, Promises } from "./content"
import { Shelf } from "./catalogue/shelf"
import { Icon } from "./icons"
import { Pending } from "./pending"

/**
 * A landing page's parts: the same ones staff arrange on the home page, in the usual form of each,
 * so that they work in every design. `first` says that no picture stands above them.
 */
export async function PageParts({ w, parts, first }: { w: ReturnType<typeof place>; parts: Section[]; first: boolean }) {
  const { shop, country, t, path } = w, { Title, many, rails, stories, Stories } = await themePartsOf(shop)
  const has = (...kinds: Section["kind"][]) => parts.some((p) => kinds.includes(p.kind)), sells = has("categories", "newest", "shelves", "category", "collection")
  const [m, rates, all, sets] = await Promise.all([sells ? market(shop, country) : null, sells ? ratesFor(shop) : null, sells ? menuCategories(shop) : [], has("collection") ? collections(shop).catch(() => []) : []])
  const selling = m && { w, currency: m.region.currency_code, rates }, top = tree(all)
  const rows = m && rowsOf({ w, region: m.region, all, sets }, many), shelf = (r: Row | undefined) => r && selling && <Shelf key={r.href} row={r} selling={selling} Heading={Title} />
  return parts.map((part, i) => {
    switch (part.kind) {
      case "banner": return <Banner key={i} w={w} banner={part} first={first && i === 0} />
      case "banners": return <Banners key={i} w={w} part={part} first={first && i === 0} />
      case "promises": return <Promises key={i} w={w} part={part} />
      case "words": return <HomeWords key={i} w={w} part={part} />
      case "articles": return <HomeArticles key={i} w={w} part={part} most={stories} Heading={Title} Cards={Stories} />
      case "categories": return top.length > 0 && <section key={i} aria-label={t.categories} className="section">
        <header><Title>{t.categories}</Title><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
        <ul className="tiles">{top.slice(0, 8).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Icon name="next" /><Pending /></Link></li>)}</ul>
      </section>
      case "newest": return <div key={i}>{shelf(rows?.newest())}</div>
      case "shelves": return <div key={i}>{top.slice(0, rails).map((c) => shelf(rows?.ofCategory(c)))}</div>
      case "category": return all.some((c) => c.handle === part.handle) && <div key={i}>{shelf(rows?.ofPart(part))}</div>
      case "collection": return sets.some((c) => c.handle === part.handle) && <div key={i}>{shelf(rows?.ofPart(part))}</div>
    }
  })
}
