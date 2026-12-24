import Link from "next/link"
import type { ReactNode } from "react"
import { branch, brandHandle, countOfEach, firstOfEach, forSale, listing } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import type { Category, Collection, Product, Region } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { mostSold } from "@/measure/sold"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import { ShopData } from "@/seo/structured"
import { productWords } from "@/seo/words"
import type { Section } from "@/settings/content"
import { designText } from "@/text/designs"
import { Icon, Pending } from ".."
import { Arrows } from "../arrows"
import { HomeArticles } from "../articles"
import { Products, type Selling } from "../catalogue/product-card"
import { writeQuery } from "../catalogue/query"
import { Recent } from "../catalogue/recent"
import type { Branch } from "../catalogue/tree"
import { Banner, HomeWords, Promises, said } from "../content"
import { Shelf } from "./home"
import { Slides } from "./slides"

type Where = ReturnType<typeof place>
type Props = { w: Where; selling: Selling | null; region?: Region; canPay: boolean; all: Category[]; top: Branch[]; sets: Collection[]; newest: Awaited<ReturnType<typeof listing>> | null }
type Hero = Omit<Extract<Section, { kind: "banner" }>, "kind">
type Still = (b: Hero, sizes: string, i?: number) => ReactNode
type Promised = Extract<Section, { kind: "promises" }>["promises"][number]
type Faced = { category: Branch; face: Product | null; many?: number }

const HALF = "(min-width: 900px) 40vw, 90vw", CARD = "(min-width: 900px) 29rem, 80vw"
const flat = (list: Branch[]): Branch[] => list.flatMap((c) => [c, ...flat(c.children)])
/** For a shop whose staff arranged nothing. */
const USUAL: Section[] = [{ kind: "newest" }, { kind: "categories" }, { kind: "shelves" }]
const NAMES = 5, KINDS = 10, PROMOS = 3, SHELVES = 4, ROW = 10, BRANDS = 14, /** Fewer best sellers than this are no row. */ BEST = 4
/** How many letters fill the widest strip once, and how many a text may have before the rest waits behind a button. */
const WIDE = 260, LONG = 1500

export async function BloomHome({ w, selling, region, canPay, all, top, sets, newest }: Props) {
  const { shop, lang, t, path } = w
  const full = Boolean(selling && region && newest?.count)
  const arranged = shop.content.home, first = arranged[0]
  // Banners at the top fill the opening, one or several to leaf through.
  const heroes: Hero[] = first?.kind === "banner" ? [first] : first?.kind === "banners" ? first.banners : []
  const parts = arranged.length ? arranged.slice(heroes.length ? 1 : 0) : USUAL
  // One question for every picture on the page that stands for a category. The page does without them.
  const below = top.flatMap((c) => c.children), kinds = (below.length >= 4 ? below : top).slice(0, KINDS), names = top.slice(0, NAMES)
  const bare = arranged.flatMap((s) => (s.kind === "banner" ? [s] : s.kind === "banners" ? s.banners : [])).flatMap((b) => (b.picture ? [] : b.button?.to ?? []))
  const leads = flat(top).filter((c) => bare.includes(`/categories/${c.handle}`))
  // A category may stand in several lists, each time with a picture of its own.
  const ask = (at: string, list: Branch[]) => list.map((c) => ({ id: at + c.id, categoryIds: branch(all, c.id) }))
  const sold = full ? mostSold(shop, ROW * 2) : []
  const [got, many, best] = full ? await Promise.all([firstOfEach(shop, region!, [...ask("name ", names), ...ask("kind ", kinds), ...ask("lead ", leads)], true), countOfEach(shop, region!, [...ask("", kinds), ...ask("name ", names)]), sold.length < BEST ? [] : forSale(shop, region!, sold, ROW).catch(() => [])]) : [new Map<string, Product>(), new Map<string, number>(), []]
  /** Behind staff's words while they gave no picture: a product of the category the banner leads to, or a new one where it leads to all of them. */
  const fresh = full ? newest!.products.filter((p) => picturesOf(p, null, shop).length) : []
  const still: Still = (b, sizes, i = 0) => {
    const to = b.button?.to, c = leads.find((x) => to === `/categories/${x.handle}`), star = fresh[i % fresh.length]
    const picture = c ? pictureFor(shop, lang, "category", c.handle, got.get(`lead ${c.id}`)) : to === "/products" && star ? picturesOf(star, null, shop)[0] : undefined
    return picture && <Picture picture={picture} alt="" sizes={sizes} />
  }
  const faced = (at: string, list: Branch[]): Faced[] => list.map((category) => ({ category, face: got.get(at + category.id) ?? null, many: many.get(category.id) ?? many.get(`name ${category.id}`) }))
  const heads = faced("name ", names), tiles = faced("kind ", kinds)
  const promos = heads.filter((x) => pictureFor(shop, lang, "category", x.category.handle, x.face)).slice(0, PROMOS), wide = arranged.length ? undefined : heads.slice(PROMOS).find((x) => !promos.includes(x) && pictureFor(shop, lang, "category", x.category.handle, x.face))
  const row = (name: string, tail: string, ask: { categoryIds?: string[]; collectionId?: string }) => full && <Shelf key={tail} selling={selling!} row={{ name, href: path + tail,
    products: async () => (await listing(shop, region!, { ...ask, filters: { inStock: true }, sort: "newest", limit: ROW, offset: 0 })).products }} />
  const shelf = (c: { id: string; name: string; handle: string }, title?: string) => row(title ?? c.name, `/categories/${c.handle}`, { categoryIds: branch(all, c.id) })

  const Part = ({ part }: { part: Section }) => {
    switch (part.kind) {
      case "banner": return <Banner w={w} banner={part} still={still(part, HALF)} />
      case "banners": return <div className="banners">{part.banners.map((b, i) => <Banner key={i} w={w} banner={b} sizes={CARD} still={still(b, CARD, i)} />)}</div>
      case "promises": return <Promises w={w} part={part} />
      case "words": return <Words w={w} part={part} />
      case "articles": return <HomeArticles w={w} part={part} />
      case "categories": return <><Kinds w={w} tiles={tiles} />{wide && <Wide w={w} one={wide} />}</>
      case "newest": return <>
        {full ? <section aria-labelledby="newest" className="section">
          <header><h2 id="newest">{t.newest}</h2><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Icon name="next" /><Pending /></Link></header>
          <Products list={newest!.products} rail={top.length > 0} fresh {...selling!} />
        </section> : <div className="nothing"><p>{t.empty}</p></div>}
        <Recent shop={shop.id} path={path} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
        {region && !canPay && <p className="panel">{t.noCheckout}</p>}
      </>
      case "shelves": return <>{top.slice(0, 1).map((c) => shelf(c))}{promos.length === PROMOS && <Promos w={w} list={promos} />}{top.slice(1, SHELVES).map((c) => shelf(c))}</>
      case "category": { const c = all.find((x) => x.handle === part.handle); return c && shelf(c, said(shop, part.title, lang)?.words) }
      case "collection": {
        const c = sets.find((x) => x.handle === part.handle)
        return c && row(said(shop, part.title, lang)?.words ?? c.title, `/collections/${c.handle}`, { collectionId: c.id })
      }
    }
  }
  return <>
    <ShopData where={w} />
    <Opening w={w} heroes={heroes} still={still} star={full ? newest!.products.find((p) => picturesOf(p, null, shop).length) : undefined} heads={heads} promises={parts.flatMap((p) => (p.kind === "promises" ? p.promises : []))} />
    {best.length >= BEST && <section aria-labelledby="best" className="section"><header><h2 id="best">{designText(lang).best}</h2></header><Products list={best} rail {...selling!} /></section>}
    {parts.map((part, i) => <Part key={i} part={part} />)}
    {full && <Brands w={w} names={newest!.facets.brands.map((b) => b.value)} />}
    {!arranged.length && <HomeArticles w={w} />}
    {region && !canPay && !parts.some((p) => p.kind === "newest") && <p className="panel">{t.noCheckout}</p>}
  </>
}

function Face({ w, handle, of, sizes }: { w: Where; handle: string; of: Product | null; sizes: string }) {
  return <Picture picture={pictureFor(w.shop, w.lang, "category", handle, of)} alt="" sizes={sizes} />
}
/** Staff's own picture fills its place. A product's stands whole on the colour of the tile. */
const cut = (w: Where, handle: string) => (w.shop.content.pictures.some((p) => p.kind === "category" && p.handle === handle) ? undefined : "cut")
/** The first categories beside staff's banners. Without a banner, the shop's name and its newest product take the place. */
function Opening({ w, heroes, still, star, heads, promises }: { w: Where; heroes: Hero[]; still: Still; star?: Product; heads: Faced[]; promises: Promised[] }) {
  const { shop, country, lang, t, path } = w, tagline = shop.brand.tagline[lang], name = `${shop.name} ${countryName(country, lang)}`
  const told = heroes.flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, title: title.words }] : [] })
  const draw = (b: Hero, i: number) => <Banner key={i} w={w} banner={b} first={i === 0} sizes="(min-width: 1100px) 75vw, 100vw" still={still(b, HALF, i)} />
  return <div className={heads.length ? "opening with" : "opening"}>
    {told.length > 0 && <h1 className="unseen">{name}</h1>}
    <div className="stage">{told.length > 1 ? <Slides label={name} names={told.map((x) => x.title)}>{told.map((x, i) => draw(x.b, i))}</Slides> : told[0] ? draw(told[0].b, 0) : <div className="hero">
      <div><h1>{name}</h1>{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>
      {star && <Link className="star" href={`${path}/products/${encodeURIComponent(star.handle)}`} prefetch={false}>
        <Picture picture={picturesOf(star, null, shop)[0]} alt="" sizes="(min-width: 900px) 24rem, 60vw" priority /><span>{productWords(star, country, lang).title}</span><Pending /></Link>}
    </div>}<Strip w={w} promises={promises} /></div>
    {heads.length > 0 && <nav className="names" aria-label={t.categories}><ul>{heads.map(({ category: c, face }) => <li key={c.id}>
      <Link href={`${path}/categories/${c.handle}`} prefetch={false}><span>{c.name}</span><Face w={w} handle={c.handle} of={face} sizes="4rem" /><Pending /></Link></li>)}</ul></nav>}
  </div>
}
/** What the shop promises, passing by under the opening. The page says it again in full, so a screen reader skips it, and anybody can stop it. */
function Strip({ w, promises }: { w: Where; promises: Promised[] }) {
  const lines = promises.flatMap((p) => said(w.shop, p.title, w.lang)?.words ?? []), long = lines.join("").length
  return long > 0 && <div className="strip"><label><input type="checkbox" className="unseen" /><span className="unseen">{designText(w.lang).pause}</span><span className="bars" aria-hidden /></label>
    <div aria-hidden>{Array.from({ length: 2 * Math.ceil(WIDE / long) }, (_, n) => <span key={n}>{lines.map((line, i) => <span key={i}>{line}</span>)}</span>)}</div></div>
}
/** A long text shows its beginning. The box opens the rest without scripts, and so does the keyboard on a link further down. */
function Words({ w, part }: { w: Where; part: Extract<Section, { kind: "words" }> }) {
  const body = said(w.shop, part.body, w.lang), text = <HomeWords w={w} part={part} />
  return body && JSON.stringify(body.words).length > LONG ? <div className="more">{text}<label><input type="checkbox" className="unseen" />{designText(w.lang).readMore}<Icon name="next" /></label></div> : text
}
function Kinds({ w: { t, path, lang }, w, tiles }: { w: Where; tiles: Faced[] }) {
  return tiles.length > 0 && <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.kinds}</h2><Link className="button" href={`${path}/categories`} prefetch={false}>{t.allCategories}<Icon name="next" /></Link></header>
    <ul className="faces">{tiles.map(({ category: c, face, many }) => <li key={c.id}><Link className={cut(w, c.handle)} href={`${path}/categories/${c.handle}`} prefetch={false}><Face w={w} handle={c.handle} of={face} sizes="(min-width: 900px) 17rem, 45vw" />
      <span className="name">{c.name}{Boolean(many) && <span className="many">{designText(lang).products(many!)}</span>}</span><Pending /></Link></li>)}</ul>
    <Arrows words={{ prev: t.prev, next: t.nextPage }} />
  </section>
}
/** One more category, as wide as the page, where staff arranged nothing. */
function Wide({ w: { t, path, lang }, w, one: { category: c, face, many } }: { w: Where; one: Faced }) {
  return <section className={`banner wide ${cut(w, c.handle) ?? ""}`}><span className="still"><Face w={w} handle={c.handle} of={face} sizes={HALF} /></span>
    <div>{Boolean(many) && <span className="many">{designText(lang).products(many!)}</span>}<h2>{c.name}</h2>{c.description && <p>{c.description}</p>}<Link className="button" href={`${path}/categories/${c.handle}`} prefetch={false}>{t.seeAll}<span className="unseen">: {c.name}</span><Pending /></Link></div></section>
}
function Promos({ w: { t, path }, w, list }: { w: Where; list: Faced[] }) {
  return <ul className="promos">{list.map(({ category: c, face }) => <li key={c.id}><Link className={cut(w, c.handle)} href={`${path}/categories/${c.handle}`} prefetch={false}>
    <Face w={w} handle={c.handle} of={face} sizes="(min-width: 900px) 29rem, 80vw" /><strong>{c.name}</strong>{c.description && <span className="says">{c.description}</span>}<span className="button">{t.seeAll}</span><Pending /></Link></li>)}</ul>
}
function Brands({ w: { t, path }, names }: { w: Where; names: string[] }) {
  return names.length > 2 && <section aria-labelledby="brands" className="section">
    <header><h2 id="brands">{t.brands}</h2></header>
    <ul className="makers">{names.slice(0, BRANDS).map((b) => { const own = brandHandle(b); return <li key={b}><Link rel={own ? undefined : "nofollow"} prefetch={false}
      href={own ? `${path}/brands/${own}` : `${path}/products${writeQuery({ page: 1, brands: [b], inStock: false, specs: {} })}`}>{b}<Pending /></Link></li> })}</ul>
    <Arrows words={{ prev: t.prev, next: t.nextPage }} />
  </section>
}
