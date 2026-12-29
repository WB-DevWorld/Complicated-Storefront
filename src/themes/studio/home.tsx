import Link from "next/link"
import { Suspense } from "react"
import { extrasOf } from "@/commerce/extras"
import { type HomeFacts, type Row, rowsOf } from "@/commerce/home"
import { openingOf, pointsOf } from "@/commerce/points"
import { HomeArticles } from "@/components/articles"
import { Products, type Selling } from "@/components/catalogue/product-card"
import { Shelf } from "@/components/catalogue/shelf"
import type { Branch } from "@/components/catalogue/tree"
import { Banner, Banners, Blocks, foreign, HomeWords, Promises, said } from "@/components/content"
import { Pending } from "@/components/pending"
import { Tabs } from "@/components/tabs"
import { branch, brands, collections, firstOfEach, inUse, listing } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import type { Product, Region } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf, showOwn } from "@/media/pictures"
import { productWords } from "@/seo/words"
import type { Section } from "@/settings/content"
import { designText } from "@/text/designs"
import { seoText } from "@/text/seo"
import { Slides } from "./live"
import type { StudioSettings } from "./settings"
import { Stage, StudioStories } from "./stories"

type Where = ReturnType<typeof place>
type Told = Omit<Extract<Section, { kind: "banner" }>, "kind">

/** For a shop whose staff arranged nothing. */
const USUAL: Section[] = [{ kind: "categories" }, { kind: "newest" }, { kind: "shelves" }, { kind: "articles", title: {} }]
/** So many of the newest products are asked for, and more of them in a shop without categories. */
const NEWEST = 10, ALONE = 24
const KINDS = 10, TABS = 4, ROWS = 10, MAKERS = 5, SETS = 10, FEW = 2, BESIDE = 3, STORIES = 4, LONG = 260, POINTS = 4

/** The home page: staff's banners across the whole width, then their parts in their order, or else the usual ones. */
export async function StudioHome({ facts }: { facts: HomeFacts; settings: StudioSettings }) {
  const { w, selling, region, canPay, all, top } = facts, { shop, lang, t } = w
  const newest = await facts.newest(top.length ? NEWEST : ALONE)
  // What has a photograph goes first. Otherwise the order stays.
  const seen = (p: Product) => picturesOf(p, null, shop).length > 0, fresh = (newest?.products ?? []).toSorted((a, b) => Number(seen(b)) - Number(seen(a)))
  const full = Boolean(selling && region && newest?.count), arranged = shop.content.home, first = arranged[0]
  // Banners at the top fill the opening, one or several to leaf through.
  const heroes: Told[] = first?.kind === "banner" ? [first] : first?.kind === "banners" ? first.banners : []
  const parts = arranged.length ? arranged.slice(heroes.length ? 1 : 0) : USUAL, kinds = top.slice(0, KINDS)
  const examples = full ? await firstOfEach(shop, region!, kinds.map((c) => ({ id: c.id, categoryIds: branch(all, c.id) })), true) : new Map<string, Product>()
  // Only pages with a part of the staff's that names a collection need them all.
  const link = /^\/(categories|collections)\/([^/?#]+)$/
  const named = parts.some((p) => p.kind === "collection" || (p.kind === "banner" ? [p] : p.kind === "banners" ? p.banners : []).some((b) => b.button?.to.startsWith("/collections/")))
  const sets = named ? await collections(shop).catch(() => []) : []
  const rows = region && rowsOf({ w, region, all, sets }, ROWS)
  /** The products a banner leads to, when it leads to a category or a collection. */
  const behind = (b: Told) => { const to = b.button?.to.match(link); return full && to ? rows?.ofPart({ kind: to[1] === "collections" ? "collection" : "category", handle: decodeURIComponent(to[2]!), title: {} }) : undefined }

  const Part = ({ part }: { part: Section }) => {
    switch (part.kind) {
      case "banner": case "banners": {
        const list = part.kind === "banner" ? [part] : part.banners, scenes = list.map((b) => ({ b, row: behind(b) }))
        if (list.length <= FEW && scenes.every((x) => x.row)) return scenes.map(({ b, row }, i) => <Scene key={i} w={w} banner={b} row={row!} selling={selling!} />)
        return part.kind === "banner" ? <Banner w={w} banner={part} /> : <Banners w={w} part={part} />
      }
      case "promises": return <Promises w={w} part={part} />
      case "words": return <Advice w={w} part={part} />
      case "articles": return <HomeArticles w={w} part={part} most={STORIES} Cards={StudioStories} />
      case "categories": return <Rounds w={w} top={kinds} examples={examples} />
      case "newest": return <>
        {full ? <ByKind title={t.newest} newest={fresh} rows={top.slice(0, TABS).map((c) => rows!.ofCategory(c))} selling={selling!} /> : <div className="nothing"><p>{t.empty}</p></div>}
        {region && !canPay && <p className="panel">{t.noCheckout}</p>}
      </>
      case "shelves": return full && <><Suspense><Makers w={w} region={region!} /></Suspense><Suspense><Sets w={w} region={region!} /></Suspense>{!top.length && !parts.some((p) => p.kind === "words") && <Closer w={w} list={fresh.filter(seen)} shown={heroes.length} selling={selling!} />}</>
      case "category": case "collection": { const one = full && rows?.ofPart(part); return one && <Shelf row={one} selling={selling!} /> }
    }
  }
  return <>
    <Lead w={w} heroes={heroes} newest={full ? fresh : []} selling={selling} />
    {parts.map((part, i) => <Part key={i} part={part} />)}
    {region && !canPay && !parts.some((p) => p.kind === "newest") && <p className="panel">{t.noCheckout}</p>}
  </>
}

/** The staff's banners across the whole page, one at a time, or else the shop's name. Words without a picture get one of the shop's newest products beside them. */
function Lead({ w, heroes, newest, selling }: { w: Where; heroes: Told[]; newest: Product[]; selling: Selling | null }) {
  const { shop, country, lang, t, path } = w
  const name = `${shop.name} ${countryName(country, lang)}`, tagline = shop.brand.tagline[lang]
  const told = heroes.flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, name: title.words }] : [] })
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
function Star({ w: { shop, country, lang, t, path }, p, first, selling }: { w: Where; selling: Selling | null; p: Product; first: boolean }) {
  const amounts = p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? [])
  return <Link className="star" href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
    <span className="blob"><Picture picture={picturesOf(p, null, shop)[0]} alt="" sizes="(min-width: 900px) 30rem, 60vw" priority={first} /></span>
    <span className="tag"><span className="soft">{t.newest}</span><strong>{productWords(p, country, lang).title}</strong>
      {selling && amounts.length > 0 && <span>{amounts.some((a) => a !== amounts[0]) && `${t.from} `}<span className="price">{money(Math.min(...amounts), selling.currency, lang)}</span></span>}</span>
    <Pending />
  </Link>
}

/** The categories as round pictures with their names on them. */
function Rounds({ w, top, examples }: { w: Where; top: Branch[]; examples: Map<string, Product> }) {
  const { shop, lang, t, path } = w
  return top.length > 0 && <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}<Pending /></Link></header>
    <ul className="rounds">{top.map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
      <Stage own={pictureFor(shop, lang, "category", c.handle)} picture={pictureFor(shop, lang, "category", c.handle, examples.get(c.id))} sizes="(min-width: 900px) 16rem, 45vw" /><strong>{c.name}</strong><Pending />
    </Link></li>)}</ul>
  </section>
}

/** Two rows of the newest products, of the whole shop or of one of its first categories. */
type ByKindProps = { title: string; newest: Product[]; rows: Row[]; selling: Selling }
function ByKind(props: ByKindProps) {
  const { title, newest, rows, selling } = props, { t, path } = selling.w
  // Few products and no categories: a row that slides has no holes at any width. Decided before anything is drawn, so the page doesn't jump.
  if (!rows.length && newest.length < ROWS) return <section className="section" aria-labelledby="newest"><header><h2 id="newest">{title}</h2><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></header><Products list={newest} rail {...selling} /></section>
  // Without categories there are no tabs to wait for or to keep room for, and two full rows leave no card alone in a third.
  if (!rows.length) return <section className="section bykind" aria-labelledby="newest"><h2 id="newest">{title}</h2><div><Products list={newest.slice(0, ROWS)} {...selling} /></div><p className="on"><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></p></section>
  return <Suspense fallback={<section className="section bykind"><h2>{title}</h2><div className="pills" /><div><Products list={newest} {...selling} /></div></section>}><Tabbed {...props} /></Suspense>
}
async function Tabbed({ title, newest, rows, selling }: ByKindProps) {
  const { t, path } = selling.w
  const kinds = (await Promise.all(rows.map(async (r) => ({ ...r, list: await r.products().catch(() => []) })))).filter((r) => r.list.length >= FEW)
  const all = [{ name: designText(selling.w.lang).all, href: `${path}/products`, list: newest }, ...kinds]
  return <section className="section bykind" aria-labelledby="newest">
    <h2 id="newest">{title}</h2>
    {/* One tab alone is no choice. */}
    {kinds.length > 0 ? <Tabs label={title} tabs={all.map(({ name, href }) => ({ name, href }))}>{all.map((r) => <Products key={r.href} list={r.list} {...selling} />)}</Tabs> : <><div className="pills" /><div><Products list={newest} {...selling} /></div></>}
    <p className="on"><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></p>
  </section>
}

async function Makers({ w, region }: { w: Where; region: Region }) {
  const { shop, path, lang } = w
  const candidates = (await brands(shop, region)).brands.toSorted((a, b) => b.count - a.count).slice(0, MAKERS * 2)
  const found = await Promise.all(candidates.map((b) => listing(shop, region, { brands: b.names, filters: { inStock: true }, sort: "newest", limit: 1, offset: 0 }).catch(() => null)))
  // A brand with nothing to show is on the page of all brands.
  const largest = candidates.flatMap((b, i) => { const picture = pictureFor(shop, lang, "brand", b.handle, found[i]?.products[0]); return picture ? [{ ...b, picture }] : [] }).slice(0, MAKERS)
  if (largest.length < FEW) return null
  return <section aria-labelledby="makers" className="section">
    <header><h2 id="makers">{seoText(lang).brands}</h2><Link href={`${path}/brands`} prefetch={false}>{w.t.seeAll}<Pending /></Link></header>
    <ul className="talls">{largest.map((b) => <li key={b.handle}><Link href={`${path}/brands/${b.handle}`} prefetch={false}>
      <Stage own={pictureFor(shop, lang, "brand", b.handle)} picture={b.picture} sizes="(min-width: 900px) 16rem, 45vw" />
      <strong>{b.name}</strong><span>{designText(lang).products(b.count)}</span><Pending /></Link></li>)}</ul>
  </section>
}
async function Sets({ w, region }: { w: Where; region: Region }) {
  const { shop, path, lang } = w
  const [all, used] = await Promise.all([collections(shop).catch(() => []), inUse(shop, region)])
  const sets = all.filter((c) => used.collections.has(c.id)).slice(0, SETS)
  if (sets.length < FEW) return null
  const examples = await Promise.all(sets.map((c) => listing(shop, region, { collectionId: c.id, filters: { inStock: true }, sort: "newest", limit: 1, offset: 0 }).catch(() => null)))
  return <section aria-labelledby="sets" className="section">
    <h2 id="sets" className="middle">{w.t.collections}</h2>
    <ul className="wallpaper">{sets.map((c, i) => <li key={c.id}><Link href={`${path}/collections/${encodeURIComponent(c.handle)}`} prefetch={false}>
      <Stage own={pictureFor(shop, lang, "collection", c.handle)} picture={pictureFor(shop, lang, "collection", c.handle, examples[i]?.products[0])} sizes="(min-width: 900px) 17rem, 45vw" /><strong>{c.title}</strong><Pending /></Link></li>)}</ul>
  </section>
}

/** A banner of the staff's that leads to a category or a collection, as a tall picture beside a few of the products in it. */
async function Scene({ w, banner, row, selling }: { w: Where; banner: Told; row: Row; selling: Selling }) {
  const list = (await row.products().catch(() => [])).slice(0, BESIDE + 1), shown = list.slice(0, BESIDE)
  const face = list.at(-1), title = said(w.shop, banner.title, w.lang)
  if (shown.length < FEW || !title) return <Banner w={w} banner={banner} />
  const text = banner.text[title.lang], button = banner.button && said(w.shop, banner.button.label, w.lang)
  return <section className="section scene" aria-label={title.words}>
    <header lang={foreign(w, title.lang)}><div><h2>{title.words}</h2>{text && <p>{text}</p>}</div>{button && <Link href={row.href} prefetch={false}>{button.words}<Pending /></Link>}</header>
    <Products list={shown} {...selling} />
    {banner.picture ? <span className="stage full"><Own w={w} picture={banner.picture} /></span> : <Stage own={undefined} picture={face && picturesOf(face, null, w.shop)[0]} sizes="(min-width: 900px) 28rem, 100vw" />}
  </section>
}
const Own = ({ w, picture }: { w: Where; picture: NonNullable<Told["picture"]> }) => <Picture picture={showOwn(w.shop, picture.src)} alt={said(w.shop, picture.alt, w.lang)?.words ?? ""} sizes="(min-width: 900px) 28rem, 100vw" />

/** What staff wrote. Its first picture, when it has one, stands beside the words. */
function Advice({ w, part }: { w: Where; part: Extract<Section, { kind: "words" }> }) {
  const body = said(w.shop, part.body, w.lang), at = body?.words.findIndex((b) => b.kind === "picture") ?? -1, picture = body?.words[at]
  if (!body || picture?.kind !== "picture") return <HomeWords w={w} part={part} />
  const title = part.title[body.lang]
  return <section className="section advice" lang={foreign(w, body.lang)}>
    <span className="shape"><Own w={w} picture={picture} /></span>
    <div className="written">{title && <h2>{title}</h2>}<Blocks w={w} blocks={body.words.filter((_, i) => i !== at)} /></div>
  </section>
}

/** One of the newest products with what is known about it, for a shop that has no categories yet to show. The one with the most to say, and not one from the top of the page. */
function Closer({ w, list, shown, selling }: { w: Where; list: Product[]; shown: number; selling: Selling }) {
  const { shop, country, lang, path } = w, words = designText(lang)
  const told = (list.length > shown ? list.slice(shown) : list).map((p) => {
    const extra = extrasOf(p, country, lang), about = productWords(p, country, lang), own = pointsOf(about.description)
    return { p, title: about.title, text: extra.summary ?? openingOf(about.description ?? "", LONG), points: (extra.features.length ? extra.features : own.points).slice(0, POINTS) }
  }).filter((x) => x.text).toSorted((a, b) => b.points.length - a.points.length)
  const one = told[0], amounts = one?.p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? []) ?? []
  return one && <section className="section advice upclose" aria-labelledby="closer">
    <span className="shape"><Picture picture={picturesOf(one.p, null, shop)[0]} alt="" sizes="(min-width: 900px) 36rem, 100vw" /></span>
    <div className="written"><p className="soft">{words.closer}</p><h2 id="closer">{one.title}</h2><p>{one.text}</p>
      {one.points.length > 0 && <ul>{one.points.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      <p className="row"><Link className="button" href={`${path}/products/${encodeURIComponent(one.p.handle)}`} prefetch={false}>{words.seeProduct}<Pending /></Link>
        {amounts.length > 0 && <span>{amounts.some((a) => a !== amounts[0]) && `${w.t.from} `}<strong className="price">{money(Math.min(...amounts), selling.currency, lang)}</strong></span>}</p></div>
  </section>
}
