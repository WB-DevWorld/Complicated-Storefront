import Link from "next/link"
import { Suspense } from "react"
import { brands, collections, inUse, listing } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import { market, type Product } from "@/lib/medusa"
import { money } from "@/lib/money"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"
import { designText } from "@/text/designs"
import { seoText } from "@/text/seo"
import { Products, WaitingRail } from "../catalogue/product-card"
import { Banner, said } from "../content"
import { Icon } from "../icons"
import { Pending } from "../pending"
import type { CategoriesProps, LeadProps, ShelvesProps, CategoryTopProps } from "./home"
import { Slides } from "./slides"
import { Tabs } from "./tabs"

const MAKERS = 5, SETS = 5, FEW = 2

/** The staff's banners across the whole page, one at a time, or else the shop's name. Words without a picture get one of the shop's newest products beside them. */
export function StudioLead({ w, banner, newest, selling }: LeadProps) {
  const { shop, country, lang, t, path } = w
  const name = `${shop.name} ${countryName(country, lang)}`, tagline = shop.brand.tagline[lang]
  const told = (banner?.kind === "banners" ? banner.banners : banner ? [banner] : []).flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, name: title.words }] : [] })
  const stars = newest.filter((x) => picturesOf(x, null, shop).length)
  const star = (i: number) => stars.length > 0 && <Star w={w} p={stars[i % stars.length]!} first={i === 0} selling={selling} />
  if (!told.length) return <section className="lead"><div className="frame"><div className="hello"><h1>{name}</h1>{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>{star(0)}</div></section>
  const frames = told.map(({ b }, i) => <div className="frame" key={i}><Banner w={w} banner={b} first={i === 0} sizes="100vw" />{!b.picture && star(i)}</div>)
  return <>
    <h1 className="unseen">{name}</h1>
    <div className="lead">{frames.length > 1 ? <Slides label={name} names={told.map((x) => x.name)} turn={{ prev: t.prev, next: t.nextPage }}>{frames}</Slides> : frames}</div>
  </>
}
/** A new product, with its name and price. */
function Star({ w: { shop, country, lang, t, path }, p, first, selling }: Pick<LeadProps, "w" | "selling"> & { p: Product; first: boolean }) {
  const amounts = p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? [])
  return <Link className="star" href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
    <span className="blob"><Picture picture={picturesOf(p, null, shop)[0]} alt="" sizes="(min-width: 900px) 30rem, 60vw" priority={first} /></span>
    <span className="tag"><span className="soft">{t.newest}</span><strong>{productWords(p, country, lang).title}</strong>
      {selling && amounts.length > 0 && <span>{amounts.some((a) => a !== amounts[0]) && `${t.from} `}<span className="price">{money(Math.min(...amounts), selling.currency, lang)}</span></span>}</span>
    <Pending />
  </Link>
}

/** A category's name on a band across the page, with one of its products and the way back up. */
export function StudioCategoryTop({ w, handle, title, example, up }: CategoryTopProps) {
  const picture = pictureFor(w.shop, w.lang, "category", handle, example)
  return <div className="band"><div className="wrap">
    {up && <Link className="up" href={w.path + up.tail} prefetch={false} aria-label={up.name}><Icon name="next" /><Pending /></Link>}<h1>{title}</h1>
    {picture && <span className="blob"><Picture picture={picture} alt="" sizes="(min-width: 900px) 20rem, 6rem" /></span>}
  </div></div>
}

export function StudioCategories({ w, top, examples }: CategoriesProps) {
  const { shop, lang, t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}<Pending /></Link></header>
    <ul className="rounds">{top.map((c) => {
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
        <Picture picture={pictureFor(shop, lang, "category", c.handle, examples.get(c.id))} alt="" sizes="(min-width: 900px) 16rem, 45vw" /><span>{c.name}</span><Pending />
      </Link></li>
    })}</ul>
  </section>
}

/** The first categories in one place, two rows of the chosen one, and then the shop's largest brands and its collections. */
export function StudioShelves({ rows, selling }: ShelvesProps) {
  const words = designText(selling.w.lang).byCategory
  return <>
    <Suspense fallback={<section className="section"><header><h2>{words}</h2></header><WaitingRail /></section>}><ByKind rows={rows} words={words} selling={selling} /></Suspense>
    <Suspense><Makers selling={selling} /></Suspense>
    <Suspense><Sets selling={selling} /></Suspense>
  </>
}
async function ByKind({ rows, words, selling }: ShelvesProps & { words: string }) {
  const all = (await Promise.all(rows.map(async (r) => ({ ...r, list: await r.products() })))).filter((r) => r.list.length >= FEW)
  return all.length > 0 && <section className="section bykind" aria-labelledby="by-kind">
    <h2 id="by-kind">{words}</h2>
    <Tabs label={words} tabs={all.map(({ name, href }) => ({ name, href }))}>{all.map((r) => <Products key={r.href} list={r.list} {...selling} />)}</Tabs>
  </section>
}
async function Makers({ selling: { w } }: Pick<ShelvesProps, "selling">) {
  const { shop, path } = w, m = await market(shop, w.country)
  const largest = m ? (await brands(shop, m.region)).brands.toSorted((a, b) => b.count - a.count).slice(0, MAKERS) : []
  if (largest.length < FEW) return null
  const examples = await Promise.all(largest.map((b) => listing(shop, m!.region, { brands: b.names, filters: { inStock: true }, sort: "newest", limit: 1, offset: 0 }).catch(() => null)))
  return <section aria-labelledby="makers" className="section">
    <header><h2 id="makers">{seoText(w.lang).brands}</h2><Link href={`${path}/brands`} prefetch={false}>{w.t.seeAll}<Pending /></Link></header>
    <ul className="talls">{largest.map((b, i) => {
      return <li key={b.handle}><Link href={`${path}/brands/${b.handle}`} prefetch={false}><strong>{b.name}</strong><span>{designText(w.lang).products(b.count)}</span><Picture picture={pictureFor(shop, w.lang, "brand", b.handle, examples[i]?.products[0])} alt="" sizes="(min-width: 900px) 16rem, 45vw" /><Pending /></Link></li>
    })}</ul>
  </section>
}
async function Sets({ selling: { w } }: Pick<ShelvesProps, "selling">) {
  const { shop, path } = w, m = await market(shop, w.country)
  if (!m) return null
  const [all, used] = await Promise.all([collections(shop).catch(() => []), inUse(shop, m.region)])
  const sets = all.filter((c) => used.collections.has(c.id)).slice(0, SETS)
  if (sets.length < FEW) return null
  const examples = await Promise.all(sets.map((c) => listing(shop, m.region, { collectionId: c.id, filters: { inStock: true }, sort: "newest", limit: 1, offset: 0 }).catch(() => null)))
  return <section aria-labelledby="sets" className="section">
    <header><h2 id="sets">{w.t.collections}</h2></header>
    <ul className="squares">{sets.map((c, i) => {
      return <li key={c.id}><Link href={`${path}/collections/${encodeURIComponent(c.handle)}`} prefetch={false}>{c.title}<Picture picture={pictureFor(shop, w.lang, "collection", c.handle, examples[i]?.products[0])} alt="" sizes="(min-width: 900px) 16rem, 45vw" /><Pending /></Link></li>
    })}</ul>
  </section>
}
