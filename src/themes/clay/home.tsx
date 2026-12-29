import Link from "next/link"
import { Fragment } from "react"
import type { HomeFacts, Row } from "@/commerce/home"
import { Pending } from "@/components"
import { HomeArticles } from "@/components/articles"
import { Products } from "@/components/catalogue/product-card"
import { Shelf } from "@/components/catalogue/shelf"
import type { Branch } from "@/components/catalogue/tree"
import { Banner, Banners, HomeWords, Promises, said } from "@/components/content"
import { countryName } from "@/lib/countries"
import type { Product } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import type { Section } from "@/settings/content"
import { Slides } from "./live"
import { ROW, Stories } from "./parts"

type Where = ReturnType<typeof place>
type Told = Omit<Extract<Section, { kind: "banner" }>, "kind">

/** For a shop whose staff arranged nothing. */
const USUAL: Section[] = [{ kind: "categories" }, { kind: "newest" }, { kind: "shelves" }]
/** `ALONE`: how many of the newest products a shop without categories shows. */
const KINDS = 10, SHELVES = 4, ARTICLES = 3, ALONE = 24

export async function ClayHome({ facts }: { facts: HomeFacts }) {
  const { w, region, canPay, selling, all, top, sets } = facts, { shop, lang, t, path } = w
  const kinds = top.slice(0, KINDS), rows = facts.rows(ROW)
  // One after the other: the faces are often products that the newest row has just read, and are not asked for twice.
  const newest = await facts.newest(top.length ? ROW : ALONE), { examples } = await facts.faces(kinds)
  const list = selling && newest?.count ? newest.products : [], full = list.length > 0
  const arranged = shop.content.home, start = arranged[0]
  // Banners at the very top belong to the opening.
  const banners: Told[] = start?.kind === "banner" ? [start] : start?.kind === "banners" ? start.banners : []
  const parts = arranged.length ? arranged.slice(banners.length ? 1 : 0) : USUAL
  const shelf = (row?: Row) => full && row && <Shelf key={row.href} row={row} selling={selling!} />

  const draw = (part: Section) => {
    switch (part.kind) {
      case "banner": return <Banner w={w} banner={part} />
      case "banners": return <Banners w={w} part={part} />
      case "promises": return <Promises w={w} part={part} />
      case "words": return <HomeWords w={w} part={part} />
      case "articles": return <HomeArticles w={w} part={part} most={ARTICLES} Cards={Stories} />
      case "categories": return kinds.length > 0 && <Kinds w={w} kinds={kinds} examples={examples} />
      case "newest": return <>
        {full ? <section aria-labelledby="newest" className="section">
          <header><h2 id="newest">{t.newest}</h2><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></header>
          <Products list={list} rail={top.length > 0} {...selling!} />
        </section> : <div className="nothing"><p>{t.empty}</p></div>}
        {region && !canPay && <p className="panel">{t.noCheckout}</p>}
      </>
      case "shelves": return top.slice(0, SHELVES).map((c) => shelf(rows?.ofCategory(c)))
      case "category": case "collection": return shelf(rows?.ofPart(part))
    }
  }
  return <>
    <Opening w={w} banners={banners} seen={list.flatMap((p) => picturesOf(p, null, shop)[0] ?? [])} />
    {parts.map((part, i) => <Fragment key={i}>{draw(part)}</Fragment>)}
    {!arranged.length && <HomeArticles w={w} most={ARTICLES} Cards={Stories} />}
    {region && !canPay && !parts.some((p) => p.kind === "newest") && <p className="panel">{t.noCheckout}</p>}
  </>
}

/**
 * What staff put first fills the width of the page, several banners as slides. The name above it is then for screen readers and search engines (clay.css).
 * With no banner, the name stands beside the newest product that has a picture. A banner without a picture borrows one the same way.
 * It holds the page's only h1 and its only picture with priority.
 */
function Opening({ w, banners, seen }: { w: Where; banners: Told[]; seen: ReturnType<typeof picturesOf> }) {
  const { shop, country, lang } = w, tagline = shop.brand.tagline[lang]
  const told = banners.flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, name: title.words }] : [] })
  const draw = (b: Told, i: number) => <Banner key={i} w={w} banner={b} first={i === 0} sizes="100vw"
    still={seen.length > 0 && <Picture picture={seen[i % seen.length]} alt="" sizes="(min-width: 700px) 45vw, 90vw" priority={i === 0} />} />
  return <>
    <div className="welcome">
      <div><h1>{shop.name} {countryName(country, lang)}</h1>{tagline && <p>{tagline}</p>}</div>
      {!told.length && seen[0] && <Picture picture={seen[0]} alt="" sizes="(min-width: 900px) 30rem, 90vw" priority />}
    </div>
    {told.length > 0 && <div className="opening">{told.length > 1
      ? <Slides label={shop.name} names={told.map((x) => x.name)}>{told.map((x, i) => draw(x.b, i))}</Slides> : draw(told[0]!.b, 0)}</div>}
  </>
}

/** The categories in one ruled row, each name beside one of its products. */
function Kinds({ w: { shop, lang, t, path }, kinds, examples }: { w: Where; kinds: Branch[]; examples: Map<string, Product> }) {
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
    <ul className="tiles">{kinds.map((c) => {
      const picture = pictureFor(shop, lang, "category", c.handle, examples.get(c.id))
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{picture && <Picture picture={picture} alt="" sizes="4rem" />}{c.name}<Pending /></Link></li>
    })}</ul>
  </section>
}
