import Link from "next/link"
import { type ReactNode, Suspense } from "react"
import { kindOf } from "@/commerce/extras"
import { brandHandle, listing } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import { market, sale } from "@/lib/medusa"
import { money } from "@/lib/money"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf, type Shown } from "@/media/pictures"
import { designText } from "@/text/designs"
import { Pending } from ".."
import { brief } from "../catalogue/brief"
import { Products, type Selling, WaitingRail } from "../catalogue/product-card"
import { writeQuery } from "../catalogue/query"
import { Banner, said } from "../content"
import { type CategoriesProps, type LeadProps, type Row, Shelf, type ShelvesProps, type TitleProps } from "./home"
import { Slides } from "../slides"
import { Tabs } from "../tabs"

/** The front page of "Volt", a shop for machines and electronics: rounded panels, and a start with everything at hand. Its header and footer are in src/themes/volt/frame.tsx. */

/** TABS categories share one place, and the next ones get a row of ROW products each, but the one at FEATURE a panel. ROW fills a wide screen from side to side. */
const KINDS = 8, BRANDS = 7, FEW = 3, TABS = 3, ROW = 6, STARS = 2, FEATURE = 1, SHOWN = 3
/** Lower prices get a place of their own when at least LEAST products have one: the best large, OFFERS more beside it. */
const LEAST = 4, OFFERS = 6, LOOKED = 60

/** The banner fills its frame, which is taller than most pictures. */
const WIDE = "(min-width: 900px) 60rem, 150vw"

/** The first word in the shop's colour, as a mark of this design. */
export function VoltTitle({ children, id }: TitleProps) {
  const [first, ...rest] = children.split(" ")
  return <h2 id={id}><span className="spark">{first}</span>{rest.length > 0 && ` ${rest.join(" ")}`}</h2>
}

/** The first screen: the kinds of product, the shop's banners or its name, and the newest product. */
export function VoltLead({ w, top, banner, newest, brands: makers, selling, examples }: LeadProps) {
  const { shop, country, lang, t, path } = w
  const name = `${shop.name} ${countryName(country, lang)}`, tagline = shop.brand.tagline[lang]
  const told = (banner?.kind === "banners" ? banner.banners : banner ? [banner] : []).flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, name: title.words }] : [] })
  // A banner without a picture shows what its button leads to: that category, or a few from all over the shop. Without categories those are the newest.
  const seen = top.flatMap((c) => { const picture = pictureFor(shop, lang, "category", c.handle, examples.get(c.id)); return picture ? [{ handle: c.handle, picture }] : [] })
  const mixed = seen.length ? seen.map((x) => x.picture) : newest.slice(STARS).flatMap((p) => picturesOf(p, null, shop)[0] ?? [])
  const display = (b: (typeof told)[number]["b"], i: number) => {
    const to = b.button?.to ?? ""
    if (b.picture || !/^\/(products|categories)(\/|$)/.test(to)) return []
    const own = seen.find((x) => to === `/categories/${x.handle}`)
    return own ? [own.picture] : mixed.length < SHOWN ? [] : Array.from({ length: SHOWN }, (_, n) => mixed[(i * SHOWN + n) % mixed.length]!)
  }
  const stars = selling && newest.length > FEW ? newest.slice(0, STARS) : []
  const brands = makers.slice(0, BRANDS)
  const shape = ["lead", top.length > 0 && "kinds-too", stars.length > 0 && "star-too"].filter(Boolean).join(" ")
  return <>
    {told.length > 0 && <h1 className="shopname">{name}</h1>}
    <div className={shape}>
      {top.length > 0 && <nav className="kinds-side" aria-label={t.categories}><ul>
        {top.slice(0, KINDS).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}><Picture picture={pictureFor(shop, lang, "category", c.handle, examples.get(c.id))} alt="" sizes="2rem" />{c.name}<Pending /></Link></li>)}
      </ul></nav>}
      <div className="stage">
        {told.length > 1 ? <Slides label={name} names={told.map((x) => x.name)} turn={{ prev: t.prev, next: t.nextPage }}>{told.map(({ b }, i) => <Stand key={i} pictures={display(b, i)}><Banner w={w} banner={b} first={i === 0} sizes={WIDE} /></Stand>)}</Slides>
          : told[0] ? <Stand pictures={display(told[0].b, 0)}><Banner w={w} banner={told[0].b} first sizes={WIDE} /></Stand>
          : <div className="hello"><h1>{name}</h1>{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>}
      </div>
      {stars.length > 0 && <section className="star" aria-labelledby="star"><h2 id="star">{t.newest}</h2><Products list={stars} {...selling!} /></section>}
    </div>
    {brands.length > FEW && <nav aria-label={t.brand}><ul className="makers">{brands.map((b) => { const own = brandHandle(b.value), mark = own && pictureFor(shop, lang, "brand", own); return <li key={b.value}>
      <Link rel={own ? undefined : "nofollow"} prefetch={false} href={own ? `${path}/brands/${own}` : `${path}/products${writeQuery({ page: 1, brands: [b.value], inStock: false, specs: {} })}`}>{mark ? <><Picture picture={mark} alt="" sizes="8rem" /><span className="unseen">{b.value}</span></> : b.value}<Pending /></Link></li> })}</ul></nav>}
  </>
}

/** A banner, with products standing on its floor when it has no picture of its own. */
function Stand({ pictures, children }: { pictures: Shown[]; children: ReactNode }) {
  return <div className={pictures.length ? "stand shows" : "stand"}>{children}{pictures.length > 0 && <div className="floor" aria-hidden>{pictures.map((x) => <Picture key={x.src} picture={x} alt="" sizes="(min-width: 900px) 16rem, 40vw" />)}</div>}</div>
}

/** Categories with a picture, because the list beside the opening has their names already. */
export function VoltCategories({ w, top, examples }: CategoriesProps) {
  const { shop, lang, t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><VoltTitle id="kinds">{t.categories}</VoltTitle><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
    <ul className="kindpics">{top.map((c) => {
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
        <Picture picture={pictureFor(shop, lang, "category", c.handle, examples.get(c.id))} alt="" sizes="(min-width: 640px) 10rem, 45vw" /><span>{c.name}</span><Pending />
      </Link></li>
    })}</ul>
  </section>
}

/** The first categories in one place, a tab for each with two rows of products. Then a row for each of the next ones, and between them the lower prices, or else one category large. */
export function VoltShelves({ rows, selling }: ShelvesProps) {
  // A shop whose products are in no category yet can still have lower prices.
  if (!rows.length) return <Suspense><OffersOr selling={selling} /></Suspense>
  const words = designText(selling.w.lang).byCategory
  return <>
    <Suspense fallback={<section className="section"><header><VoltTitle>{words}</VoltTitle></header><WaitingRail /></section>}><Filled rows={rows.slice(0, TABS)} words={words} selling={selling} /></Suspense>
    {rows.slice(TABS).map((r, i) => i === FEATURE ? <Suspense key={r.href}><OffersOr row={r} selling={selling} /></Suspense>
      : <Shelf key={r.href} row={{ ...r, products: async () => (await r.products()).slice(0, ROW) }} selling={selling} Heading={VoltTitle} />)}
  </>
}
/** What costs less now, the largest drop first. A day stands beside it only when that is the last one for all of them. Without enough of them it is `row`, large. */
async function OffersOr({ row, selling }: { row?: Row; selling: Selling }) {
  const { w, currency } = selling, { shop, lang, t, path } = w, words = designText(lang)
  const m = await market(shop, w.country)
  const found = m && await listing(shop, m.region, { filters: { sale: true, inStock: true }, sort: "newest", limit: LOOKED, offset: 0 }).catch(() => null)
  const all = (found?.products ?? []).flatMap((p) => { const best = p.variants.flatMap((v) => { const s = sale(v); return s ? [{ ...s, v }] : [] }).sort((a, b) => b.off - a.off)[0]; return best ? [{ p, ...best }] : [] }).sort((a, b) => b.off - a.off)
  const [first, ...rest] = all.slice(0, OFFERS + 1)
  if (!m || !first || all.length < LEAST) return row ? <Feature row={row} selling={selling} /> : null
  const { name, href, picture } = brief(w, m.region, first.p), ends = all.map((x) => kindOf(x.v, lang).saleEnds), day = ends[0]
  const until = day && ends.every((d) => d?.getTime() === day.getTime()) && <time dateTime={day.toISOString()}>{day.toLocaleDateString(lang === "en" ? "en-GB" : lang, { day: "numeric", month: "long", timeZone: "UTC" })}</time>
  return <section className="section feature offers" aria-labelledby="offers">
    <header><div><VoltTitle id="offers">{words.offers}</VoltTitle><p>{until ? <>{words.until} {until}</> : words.offersMore}</p></div>
      <Link href={`${path}/products${writeQuery({ page: 1, brands: [], inStock: false, sale: true, specs: {} })}`} prefetch={false}>{t.seeAll}<span className="unseen">: {words.offers}</span><Pending /></Link></header>
    <Link href={href} prefetch={false}><span><strong>{name}</strong>
      <span><s className="was"><span className="unseen">{t.priceBefore}: </span>{money(first.was, currency, lang)}</s> <span className="price">{money(first.v.calculated_price!.calculated_amount, currency, lang)}</span></span></span>
      {picture && <Picture picture={picture} alt="" sizes="(min-width: 1200px) 45rem, 100vw" />}{first.off > 0 && <span className="off">−{first.off}%</span>}<Pending /></Link>
    <Products list={rest.map((x) => x.p)} {...selling} />
  </section>
}
async function Feature({ row: { name, href, products }, selling }: { row: Row; selling: Selling }) {
  const list = (await products()).slice(0, ROW), { shop, t } = selling.w
  const picture = list.map((p) => picturesOf(p, null, shop)[0]).find(Boolean)
  return list.length < 2 ? null : <section className="section feature" aria-label={name}>
    <Link href={href} prefetch={false}><span><strong>{name}</strong><span className="button">{t.seeAll}</span></span>{picture && <Picture picture={picture} alt="" sizes="(min-width: 1200px) 45rem, 100vw" />}<Pending /></Link>
    <Products list={list} {...selling} />
  </section>
}
async function Filled({ rows, words, selling }: ShelvesProps & { words: string }) {
  const all = (await Promise.all(rows.map(async (r) => ({ ...r, list: (await r.products()).slice(0, 2 * ROW) })))).filter((r) => r.list.length > 1)
  if (!all.length) return null
  return <section className="section tabbed" aria-labelledby="by-kind">
    <header><VoltTitle id="by-kind">{words}</VoltTitle></header>
    <Tabs label={words} tabs={all.map(({ name, href }) => ({ name, href }))}>{all.map((r) => <Products key={r.href} list={r.list} rail {...selling} />)}</Tabs>
  </section>
}
