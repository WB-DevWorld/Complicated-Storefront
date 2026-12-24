import Link from "next/link"
import { Suspense } from "react"
import { branch, firstOfEach, type listing } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import type { Category, Collection, Product, Region } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { ShopData } from "@/seo/structured"
import { productWords } from "@/seo/words"
import type { Section } from "@/settings/content"
import { Icon, Pending } from ".."
import { Products, type Selling } from "../catalogue/product-card"
import { writeQuery } from "../catalogue/query"
import { Shelf } from "../catalogue/shelf"
import type { Branch } from "../catalogue/tree"
import { Banner, HomeWords, said } from "../content"

type Where = ReturnType<typeof place>
type Props = { w: Where; selling: Selling | null; region?: Region; canPay: boolean; all: Category[]; top: Branch[]; sets: Collection[]; newest: Awaited<ReturnType<typeof listing>> | null }
type Hero = Extract<Section, { kind: "banner" }>
type Faced = { category: Branch; face: Product | null }

/** For a shop whose staff arranged nothing. */
const USUAL: Section[] = [{ kind: "newest" }, { kind: "categories" }, { kind: "shelves" }]
const NAMES = 6, KINDS = 10, PROMOS = 3, SHELVES = 4, BRANDS = 12

/** Banners that follow each other stand side by side. Everything else keeps the order staff chose. */
function rows(parts: Section[]): (Section | Hero[])[] {
  const out: (Section | Hero[])[] = []
  for (const p of parts) {
    const last = out.at(-1)
    if (p.kind !== "banner") out.push(p)
    else if (Array.isArray(last)) last.push(p)
    else out.push([p])
  }
  return out
}

export async function BloomHome({ w, selling, region, canPay, all, top, sets, newest }: Props) {
  const { shop, lang, t, path } = w
  const full = Boolean(selling && region && newest?.count)
  const arranged = shop.content.home, first = arranged[0]
  const hero = first?.kind === "banner" ? first : undefined
  const parts = arranged.length ? arranged.slice(hero ? 1 : 0) : USUAL
  // One question for every picture on the page that stands for a category. The page does without them.
  const below = top.flatMap((c) => c.children), kinds = (below.length >= 4 ? below : top).slice(0, KINDS), names = top.slice(0, NAMES)
  // A category may stand in both lists, each time with a picture of its own.
  const ask = (at: string, list: Branch[]) => list.map((c) => ({ id: at + c.id, categoryIds: branch(all, c.id) }))
  const got = full ? await firstOfEach(shop, region!, [...ask("name ", names), ...ask("kind ", kinds)], true) : new Map<string, Product>()
  const faced = (at: string, list: Branch[]): Faced[] => list.map((category) => ({ category, face: got.get(at + category.id) ?? null }))
  const heads = faced("name ", names), tiles = faced("kind ", kinds)
  const promos = heads.filter((x) => x.face).slice(0, PROMOS)
  const row = (c: { id: string; name: string; handle: string }, title?: string) => full && <Shelf key={c.id} name={title ?? c.name} to={`/categories/${c.handle}`} ask={{ categoryIds: branch(all, c.id) }} region={region!} selling={selling!} />

  const Part = ({ part }: { part: Section }) => {
    switch (part.kind) {
      case "banner": return <Banner w={w} banner={part} first={false} />
      case "words": return <HomeWords w={w} part={part} />
      case "categories": return <Kinds w={w} tiles={tiles} />
      case "newest": return <>
        {full ? <section aria-labelledby="newest" className="section">
          <header><h2 id="newest">{t.newest}</h2><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Icon name="next" /><Pending /></Link></header>
          <Products list={newest!.products} rail={top.length > 0} fresh {...selling!} />
        </section> : <div className="nothing"><p>{t.empty}</p></div>}
        {region && !canPay && <p className="panel">{t.noCheckout}</p>}
      </>
      case "shelves": return <>{top.slice(0, 1).map((c) => row(c))}{promos.length === PROMOS && <Promos w={w} list={promos} />}{top.slice(1, SHELVES).map((c) => row(c))}</>
      case "category": { const c = all.find((x) => x.handle === part.handle); return c && row(c, said(shop, part.title, lang)?.words) }
      case "collection": {
        const c = sets.find((x) => x.handle === part.handle)
        return full && c && <Shelf name={said(shop, part.title, lang)?.words ?? c.title} to={`/collections/${c.handle}`} ask={{ collectionId: c.id }} region={region!} selling={selling!} />
      }
    }
  }
  return <>
    <ShopData where={w} />
    <Opening w={w} hero={hero} star={full ? newest!.products.find((p) => picturesOf(p, null, shop).length) : undefined} heads={heads} />
    {rows(parts).map((x, i) => (Array.isArray(x)
      ? x.length === 1 ? <Banner key={i} w={w} banner={x[0]!} first={false} /> : <div key={i} className="banners">{x.map((b, n) => <Banner key={n} w={w} banner={b} first={false} />)}</div>
      : <Suspense key={i}><Part part={x} /></Suspense>))}
    {full && <Brands w={w} names={newest!.facets.brands.map((b) => b.value)} />}
    {region && !canPay && !parts.some((p) => p.kind === "newest") && <p className="panel">{t.noCheckout}</p>}
  </>
}

function Face({ w, of, sizes }: { w: Where; of: Product | null; sizes: string }) {
  return <Picture picture={of && picturesOf(of, null, w.shop)[0]} alt="" sizes={sizes} />
}
/** The shop's name and its banner, beside the first categories. Without a banner, its newest product takes the place. */
function Opening({ w, hero, star, heads }: { w: Where; hero?: Hero; star?: Product; heads: Faced[] }) {
  const { shop, country, lang, t, path } = w, tagline = shop.brand.tagline[lang]
  const title = <><h1>{shop.name} {countryName(country, lang)}</h1>{tagline && <p>{tagline}</p>}</>
  return <div className={heads.length ? "opening with" : "opening"}>
    {hero && <div className="welcome">{title}</div>}
    {hero ? <Banner w={w} banner={hero} first /> : <div className="hero">
      <div>{title}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Icon name="next" /><Pending /></Link></div>
      {star && <Link className="star" href={`${path}/products/${encodeURIComponent(star.handle)}`} prefetch={false}>
        <Picture picture={picturesOf(star, null, shop)[0]} alt="" sizes="(min-width: 900px) 24rem, 60vw" priority /><span>{productWords(star, country, lang).title}</span><Pending /></Link>}
    </div>}
    {heads.length > 0 && <nav className="names" aria-label={t.categories}><ul>{heads.map(({ category: c, face }) => <li key={c.id}>
      <Link href={`${path}/categories/${c.handle}`} prefetch={false}><span>{c.name}</span><Face w={w} of={face} sizes="4rem" /><Pending /></Link></li>)}</ul></nav>}
  </div>
}
function Kinds({ w: { t, path }, w, tiles }: { w: Where; tiles: Faced[] }) {
  return tiles.length > 0 && <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.kinds}</h2><Link href={`${path}/categories`} prefetch={false}>{t.allCategories}</Link></header>
    <ul className="faces">{tiles.map(({ category: c, face }) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}><Face w={w} of={face} sizes="(min-width: 900px) 15rem, 45vw" /><span>{c.name}</span><Pending /></Link></li>)}</ul>
  </section>
}
function Promos({ w: { t, path }, w, list }: { w: Where; list: Faced[] }) {
  return <ul className="promos">{list.map(({ category: c, face }) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
    <Face w={w} of={face} sizes="(min-width: 900px) 24rem, 80vw" /><strong>{c.name}</strong>{c.description && <span className="says">{c.description}</span>}<span className="button">{t.seeAll}</span><Pending /></Link></li>)}</ul>
}
function Brands({ w: { t, path }, names }: { w: Where; names: string[] }) {
  return names.length > 2 && <section aria-labelledby="brands" className="section">
    <header><h2 id="brands">{t.brands}</h2></header>
    <ul className="makers">{names.slice(0, BRANDS).map((b) => <li key={b}><Link rel="nofollow" prefetch={false} href={`${path}/products${writeQuery({ page: 1, brands: [b], inStock: false, specs: {} })}`}>{b}<Pending /></Link></li>)}</ul>
  </section>
}
