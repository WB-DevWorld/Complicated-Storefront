import Link from "next/link"
import { Suspense } from "react"
import { tradeForm } from "@/auth/trade-request"
import { Icon, Pending } from "@/components"
import { HomeArticles } from "@/components/articles"
import { sale } from "@/components/catalogue/offer"
import { Products, type Selling, WaitingRail } from "@/components/catalogue/product-card"
import { writeQuery } from "@/components/catalogue/query"
import { Recent } from "@/components/catalogue/recent"
import type { Branch } from "@/components/catalogue/tree"
import { Banner, Banners, Go, HomeWords, Promises, said } from "@/components/content"
import { branch, brandHandle, countOfEach, firstOfEach, forSale, listing } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import type { Category, Collection, Product, Region } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import type { place } from "@/lib/page"
import { mostSold } from "@/measure/sold"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import { ShopData } from "@/seo/structured"
import { productWords } from "@/seo/words"
import type { Section } from "@/settings/content"
import { Slides } from "./live"
import { Mark } from "./marks"
import { atlasText } from "./text"

type Where = ReturnType<typeof place>
type Props = { w: Where; selling: Selling | null; region?: Region; canPay: boolean; all: Category[]; top: Branch[]; sets: Collection[]; newest: Awaited<ReturnType<typeof listing>> | null }
type Told = Omit<Extract<Section, { kind: "banner" }>, "kind">

/** For a shop whose staff arranged nothing. */
const USUAL: Section[] = [{ kind: "categories" }, { kind: "newest" }, { kind: "shelves" }]
const DEPARTMENTS = 8, BELOW = 3, BESIDE = 2, SHELVES = 4, ROW = 10, FEW = 3, STEPS = 4, UNDER = 5, IN_AISLE = 4, BEST = 4, BRANDS = 14

export async function AtlasHome({ w, selling, region, canPay, all, top, sets, newest }: Props) {
  const { shop, lang, t, path } = w, words = atlasText(lang)
  const full = Boolean(selling && region && newest?.count), pool = full ? newest!.products : []
  const arranged = shop.content.home, first = arranged[0]
  // Banners at the top belong to the opening.
  const banners: Told[] = first?.kind === "banner" ? [first] : first?.kind === "banners" ? first.banners : []
  const parts = arranged.length ? arranged.slice(banners.length ? 1 : 0) : USUAL
  const kinds = top.slice(0, DEPARTMENTS), groups = kinds.map((c) => ({ id: c.id, categoryIds: branch(all, c.id) }))
  const [faces, counts] = full && groups.length ? await Promise.all([firstOfEach(shop, region!, groups, true), countOfEach(shop, region!, groups)]) : [new Map<string, Product>(), new Map<string, number>()]
  const offers = pool.filter((p) => p.variants.some((v) => sale(v)))
  const bulk = pool.flatMap((p) => {
    const v = p.variants.find((x) => x.calculated_price && quantitySteps(x.prices, selling!.currency).length)
    return v ? [{ p, steps: quantitySteps(v.prices, selling!.currency) }] : []
  }).slice(0, FEW)
  const row = (name: string, tail: string, ask: Ask) => full && <Suspense key={tail} fallback={<section className="section"><header><h2>{name}</h2></header><WaitingRail /></section>}><Row name={name} href={path + tail} selling={selling!} region={region!} ask={ask} /></Suspense>
  const shelf = (c: { id: string; name: string; handle: string }, title?: string) => row(title ?? c.name, `/categories/${c.handle}`, { categoryIds: branch(all, c.id) })

  const Part = ({ part }: { part: Section }) => {
    switch (part.kind) {
      case "banner": return <Banner w={w} banner={part} />
      case "banners": return <Banners w={w} part={part} />
      case "promises": return <Promises w={w} part={part} />
      case "words": return <HomeWords w={w} part={part} />
      case "articles": return <HomeArticles w={w} part={part} />
      case "categories": return <Departments w={w} kinds={kinds} faces={faces} counts={counts} />
      case "newest": return <>
        {full ? <section aria-labelledby="newest" className="section">
          <header><h2 id="newest">{t.newest}</h2><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></header>
          <Products list={pool.slice(0, ROW)} rail={top.length > 0} {...selling!} />
        </section> : <div className="nothing"><p>{t.empty}</p></div>}
        {region && !canPay && <p className="panel">{t.noCheckout}</p>}
        {full && <Suspense><Best selling={selling!} region={region!} /></Suspense>}
        {offers.length >= FEW && <section aria-labelledby="offers" className="section offers">
          <header><div><h2 id="offers">{words.offers}</h2><p>{words.offersMore}</p></div></header>
          <Products list={offers.slice(0, ROW)} rail {...selling!} />
        </section>}
        {bulk.length === FEW && <Bulk list={bulk} selling={selling!} />}
      </>
      // Every second department opens as an aisle, so that the page doesn't read as one row after another.
      case "shelves": return <>{top.slice(0, SHELVES).map((c, i) => i % 2 && full ? <Aisle key={c.id} c={c} n={counts.get(c.id)} selling={selling!} ask={{ region: region!, categoryIds: branch(all, c.id) }} /> : shelf(c))}</>
      case "category": { const c = all.find((x) => x.handle === part.handle); return c && shelf(c, said(shop, part.title, lang)?.words) }
      case "collection": {
        const c = sets.find((x) => x.handle === part.handle)
        return c && row(said(shop, part.title, lang)?.words ?? c.title, `/collections/${c.handle}`, { collectionId: c.id })
      }
    }
  }
  return <>
    <ShopData where={w} />
    <Opening w={w} banners={banners} stars={pool.filter((p) => picturesOf(p, null, shop).length)} selling={selling} kinds={kinds} faces={faces} counts={counts} />
    {parts.map((part, i) => <Part key={i} part={part} />)}
    {full && <Brands w={w} names={newest!.facets.brands.map((b) => b.value)} />}
    <Recent shop={shop.id} path={path} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
    {!arranged.length && <HomeArticles w={w} />}
    {region && !canPay && !parts.some((p) => p.kind === "newest") && <p className="panel">{t.noCheckout}</p>}
    <Doors w={w} />
  </>
}

type Shown = { w: Where; kinds: Branch[]; faces: Map<string, Product>; counts: Map<string, number> }
/** Staff's banners, or the shop's name with its newest product as the product page shows it. Two departments stand beside it. A banner without a picture shows a product too. */
function Opening({ w, banners, stars, selling, kinds, faces, counts }: Shown & { banners: Told[]; stars: Product[]; selling: Selling | null }) {
  const { shop, country, lang, t, path } = w, name = `${shop.name} ${countryName(country, lang)}`, tagline = shop.brand.tagline[lang]
  const told = banners.flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, title: title.words }] : [] })
  const beside = kinds.flatMap((c) => { const picture = pictureFor(shop, lang, "category", c.handle, faces.get(c.id)); return picture ? [{ c, picture }] : [] }).slice(0, BESIDE)
  const own = banners.filter((b) => !b.picture)
  const draw = (b: Told, i: number) => {
    const star = b.picture ? undefined : stars[own.indexOf(b)], text = said(shop, b.text, lang), button = b.button && said(shop, b.button.label, lang)
    return star ? <section key={i} className="hero">
      <div><h2>{said(shop, b.title, lang)!.words}</h2>{text && <p>{text.words}</p>}{button && <p className="row"><Go w={w} to={b.button!.to} className="button">{button.words}</Go></p>}</div>
      <Star w={w} p={star} selling={selling} first={i === 0} /></section> : <Banner key={i} w={w} banner={b} first={i === 0} sizes="(min-width: 1000px) 60rem, 100vw" />
  }
  return <div className={beside.length === BESIDE ? "opening with" : "opening"}>
    {told.length > 0 && <h1 className="unseen">{name}</h1>}
    {told.length > 1 ? <Slides label={name} names={told.map((x) => x.title)} turn={{ prev: t.prev, next: t.nextPage }}>{told.map((x, i) => draw(x.b, i))}</Slides> : told[0] ? draw(told[0].b, 0) : <div className="hero">
      <div><h1>{name}</h1>{tagline && <p>{tagline}</p>}
        <p className="row"><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link>{kinds.length > 0 && <Link className="button quiet" href={`${path}/categories`} prefetch={false}>{t.allCategories}<Pending /></Link>}</p></div>
      {stars[0] && <Star w={w} p={stars[0]} selling={selling} first />}
    </div>}
    {beside.length === BESIDE && <div className="flank">{beside.map(({ c, picture }) => <Link key={c.id} href={`${path}/categories/${c.handle}`} prefetch={false}>
      <span><strong>{c.name}</strong><span className="soft">{atlasText(lang).products(counts.get(c.id) ?? 0)}</span><span className="go">{t.seeAll}<Icon name="next" /></span></span><Picture picture={picture} alt="" sizes="11rem" /><Pending /></Link>)}</div>}
  </div>
}
/** One product as a card of its own, with its name and price. */
function Star({ w: { shop, country, lang, path }, p, selling, first }: { w: Where; p: Product; selling: Selling | null; first?: boolean }) {
  const price = selling && p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? []).sort((a, b) => a - b)[0]
  return <Link className="star" href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
    <Picture picture={picturesOf(p, null, shop)[0]} alt="" sizes="(min-width: 900px) 24rem, 80vw" priority={first} />
    <span className="tagged"><span>{productWords(p, country, lang).title}</span>{typeof price === "number" && <span className="price">{money(price, selling!.currency, lang)}</span>}</span><Pending /></Link>
}
/** Each department as a card: its name, what is under it, and one of its products. */
function Departments({ w, kinds, faces, counts }: Shown) {
  const { shop, lang, t, path } = w, words = atlasText(lang)
  return kinds.length > 0 && <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{words.departments}</h2><Link href={`${path}/categories`} prefetch={false}>{t.allCategories}<Pending /></Link></header>
    <ul className="departments">{kinds.map((c) => { const n = counts.get(c.id); return <li key={c.id}>
      <div><h3><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link></h3>{n !== undefined && <p className="soft">{words.products(n)}</p>}
        {c.children.length > 0 && <ul>{c.children.slice(0, BELOW).map((x) => <li key={x.id}><Link href={`${path}/categories/${x.handle}`} prefetch={false}>{x.name}</Link></li>)}</ul>}</div>
      <Picture picture={pictureFor(shop, lang, "category", c.handle, faces.get(c.id))} alt="" sizes="8rem" />
    </li> })}</ul>
  </section>
}
/** A department with its name, what is under it and a few products side by side. */
function Aisle({ c, n, selling, ask }: { c: Branch; n?: number; selling: Selling; ask: { region: Region; categoryIds: string[] } }) {
  const { w: { lang, t, path } } = selling, id = `aisle-${c.handle}`, to = `${path}/categories/${c.handle}`
  return <section aria-labelledby={id} className="aisle">
    <div><h2 id={id}>{c.name}</h2>{n !== undefined && <p>{atlasText(lang).products(n)}</p>}
      {c.children.length > 0 && <ul>{c.children.slice(0, UNDER).map((x) => <li key={x.id}><Link href={`${path}/categories/${x.handle}`} prefetch={false}>{x.name}</Link></li>)}</ul>}
      <Link className="button" href={to} prefetch={false}>{t.seeAll}<Pending /></Link></div>
    <Suspense fallback={<WaitingRail />}><Few selling={selling} ask={ask} /></Suspense>
  </section>
}
async function Few({ selling, ask: { region, categoryIds } }: { selling: Selling; ask: { region: Region; categoryIds: string[] } }) {
  const list = await newestOf(selling, region, { categoryIds }, IN_AISLE)
  return list.length ? <Products list={list} {...selling} /> : null
}
type Ask = { categoryIds?: string[]; collectionId?: string }
/** Never a reason to lose the page. */
const newestOf = async (selling: Selling, region: Region, ask: Ask, limit: number) => (await listing(selling.w.shop, region, { ...ask, filters: { inStock: true }, sort: "newest", limit, offset: 0 }).catch(() => null))?.products ?? []
/** One row of products, and nothing with fewer than two. */
async function Row({ name, href, selling, region, ask }: { name: string; href: string; selling: Selling; region: Region; ask: Ask }) {
  const list = await newestOf(selling, region, ask, ROW)
  return list.length < 2 ? null : <section className="section" aria-label={name}>
    <header><h2>{name}</h2><Link href={href} prefetch={false}>{selling.w.t.seeAll}<span className="unseen">: {name}</span><Pending /></Link></header>
    <Products list={list} rail {...selling} />
  </section>
}
/** What customers bought most, by the shop's own count (src/measure/sold.ts). Nothing before enough products were sold, and nothing where staff don't show the count. */
async function Best({ selling, region }: { selling: Selling; region: Region }) {
  const { shop, lang } = selling.w, ids = mostSold(shop, ROW * 2)
  if (ids.length < BEST) return null
  const list = await forSale(shop, region, ids, ROW).catch(() => [])
  return list.length < BEST ? null : <section aria-labelledby="best" className="section">
    <header><h2 id="best">{atlasText(lang).best}</h2></header>
    <Products list={list} rail {...selling} />
  </section>
}
/** Products whose price falls with the quantity, each with its table, as on the product page. */
function Bulk({ list, selling: { w, currency } }: { list: { p: Product; steps: ReturnType<typeof quantitySteps> }[]; selling: Selling }) {
  const { shop, country, lang, t, path } = w, words = atlasText(lang)
  return <section aria-labelledby="bulk" className="section inbulk">
    <header><div><h2 id="bulk">{words.bulk}</h2><p>{words.bulkMore}</p></div></header>
    <ul>{list.map(({ p, steps }) => { const { title } = productWords(p, country, lang); return <li key={p.id}>
      <Picture picture={picturesOf(p, null, shop)[0]} alt="" sizes="7rem" />
      <div><h3><Link href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>{title}<Pending /></Link></h3>
        <table><thead><tr><th scope="col">{t.quantity}</th><th scope="col">{t.priceEach}</th></tr></thead>
          <tbody>{steps.slice(0, STEPS).map((s) => <tr key={s.from}><td>{s.to === null ? `${s.from}+` : s.from === s.to ? s.from : `${s.from} – ${s.to}`}</td><td>{money(s.amount, currency, lang)}</td></tr>)}</tbody></table></div>
    </li> })}</ul>
  </section>
}
function Brands({ w: { t, path }, names }: { w: Where; names: string[] }) {
  return names.length >= FEW && <section aria-labelledby="brands" className="section">
    <header><h2 id="brands">{t.brands}</h2></header>
    <ul className="makers">{names.slice(0, BRANDS).map((b) => { const own = brandHandle(b); return <li key={b}><Link rel={own ? undefined : "nofollow"} prefetch={false}
      href={own ? `${path}/brands/${own}` : `${path}/products${writeQuery({ page: 1, brands: [b], inStock: false, specs: {} })}`}>{b}<Pending /></Link></li> })}</ul>
  </section>
}
/** Two ways on: for a business that wants trade prices, where the shop takes requests, and for somebody in another country. */
function Doors({ w }: { w: Where }) {
  const { shop, country, lang, t, path } = w, words = atlasText(lang)
  return <div className="doors">
    {tradeForm(w) && <section><span className="dot"><Mark name="building" /></span><div><h2>{words.tradeTitle}</h2><p>{t.tradeWhy}</p></div><Link className="button quiet" href={`${path}/account/trade`} prefetch={false}>{t.tradeGo}</Link></section>}
    <section><span className="dot"><Mark name="globe" /></span><div><h2>{words.world} {countryName(country, lang)}</h2><p>{words.worldMore}</p></div><a className="button quiet" href={shop.publicPath || "/"}>{t.changeCountry}</a></section>
  </div>
}
