import Link from "next/link"
import { menuCategories, tree } from "@/components/catalogue/tree"
import { branch, collections, listing } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import type { Section } from "@/settings/content"
import { HomeArticles } from "./articles"
import { Banner, Banners, HomeWords, Promises, said } from "./content"
import { partsOf } from "./designs"
import { type Row, Shelf } from "./designs/home"
import { Icon } from "./icons"
import { Pending } from "./pending"

/**
 * A landing page's parts: the same ones staff arrange on the home page, in the usual form of each,
 * so that they work in every design. `first` says that no picture stands above them.
 */
export async function PageParts({ w, parts, first }: { w: ReturnType<typeof place>; parts: Section[]; first: boolean }) {
  const { shop, country, lang, t, path } = w, { Title, many, rails, stories, Stories } = partsOf(shop)
  const has = (...kinds: Section["kind"][]) => parts.some((p) => kinds.includes(p.kind)), sells = has("categories", "newest", "shelves", "category", "collection")
  const [m, rates, all, sets] = await Promise.all([sells ? market(shop, country) : null, sells ? ratesFor(shop) : null, sells ? menuCategories(shop) : [], has("collection") ? collections(shop).catch(() => []) : []])
  const selling = m && { w, currency: m.region.currency_code, rates }, top = tree(all)
  const row = (name: string, tail: string, ask: { categoryIds?: string[]; collectionId?: string }): Row => ({ name, href: path + tail,
    products: async () => (await listing(shop, m!.region, { ...ask, filters: { inStock: true }, sort: "newest", limit: many, offset: 0 })).products })
  const shelf = (r: Row | undefined) => r && selling && <Shelf key={r.href} row={r} selling={selling} Heading={Title} />
  const ofCategory = (c: { id: string; name: string; handle: string }, title = c.name) => shelf(row(title, `/categories/${c.handle}`, { categoryIds: branch(all, c.id) }))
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
      case "newest": return <div key={i}>{shelf(row(t.newest, "/products", {}))}</div>
      case "shelves": return <div key={i}>{top.slice(0, rails).map((c) => ofCategory(c))}</div>
      case "category": { const c = all.find((x) => x.handle === part.handle); return c && <div key={i}>{ofCategory(c, said(shop, part.title, lang)?.words)}</div> }
      case "collection": { const c = sets.find((x) => x.handle === part.handle); return c && <div key={i}>{shelf(row(said(shop, part.title, lang)?.words ?? c.title, `/collections/${c.handle}`, { collectionId: c.id }))}</div> }
    }
  })
}
