import Link from "next/link"
import { type ReactNode, Suspense } from "react"
import type { Selling } from "@/commerce/card"
import type { HomeFacts, Row } from "@/commerce/home"
import { Pending } from "@/components"
import { HomeArticles } from "@/components/articles"
import { Arrows } from "@/components/arrows"
import { WaitingRail } from "@/components/catalogue/product-card"
import type { Branch } from "@/components/catalogue/tree"
import { Banner, Banners, HomeWords, Promises } from "@/components/content"
import { Tabs } from "@/components/tabs"
import { brands } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import type { Product, Region } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { productWords } from "@/seo/words"
import type { Section } from "@/settings/content"
import { designText } from "@/text/designs"
import { Covers } from "./card"
import parts from "./parts"
import { coverOf, Pick, PICKED } from "./pick"

/** The front page of the bookshop: covers in ruled rows, and a few panels in the shop's own colours. */
type Where = ReturnType<typeof place>
type Told = Omit<Extract<Section, { kind: "banner" }>, "kind">
/** For a shop whose staff arranged nothing. */
const USUAL: Section[] = [{ kind: "newest" }, { kind: "shelves" }]
/** Without categories the newest products are the whole page, so there are more of them. */
const { many: ROW, rails: SHELVES } = parts, KINDS = 10, POOL = 24
const COVERS = 3, WORDS = 7, PANELS = 4
/** So many letters fill a wide screen. Half of what passes by must, or a gap shows. */
const WIDE = 80

export async function FolioHome({ facts }: { facts: HomeFacts }) {
  const { w, region, canPay, selling, top } = facts, { shop, t, path } = w, kinds = top.slice(0, KINDS)
  // One after the other: the pictures are often of products that the newest row has just read.
  const newest = await facts.newest(top.length ? ROW : POOL), { examples } = await facts.faces(kinds), rows = facts.rows(ROW)
  const full = selling && region && rows && newest && newest.count > 0 ? { selling, region, rows, newest: newest.products } : null
  const arranged = shop.content.home, start = arranged[0]
  // Banners at the very top belong to the opening.
  const told: Told[] = start?.kind === "banner" ? [start] : start?.kind === "banners" ? start.banners : []
  const parts = arranged.length ? arranged.slice(told.length ? 1 : 0) : USUAL

  const Part = ({ part }: { part: Section }) => {
    switch (part.kind) {
      case "banner": return <Banner w={w} banner={part} />
      case "banners": return <Banners w={w} part={part} />
      case "promises": return <Promises w={w} part={part} />
      case "words": return <HomeWords w={w} part={part} />
      case "articles": return <HomeArticles w={w} part={part} Heading={Heading} />
      case "categories": return top.length > 0 && <Aisles w={w} top={kinds} examples={examples} />
      case "newest": return <>
        {full ? <section aria-labelledby="newest" className="section">
          <header><h2 id="newest">{t.newest}</h2><Link href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></header>
          <Covers list={full.newest} rail={top.length > 0} {...full.selling} />
        </section> : <div className="nothing"><p>{t.empty}</p></div>}
        {region && !canPay && <p className="panel">{t.noCheckout}</p>}
      </>
      case "shelves": return full && <Shelves rows={top.slice(0, SHELVES).map((c) => full.rows.ofCategory(c))} selling={full.selling} region={full.region} />
      case "category": case "collection": { const row = full?.rows.ofPart(part); return full && row && <Suspense fallback={<Waiting name={row.name} />}><Chosen row={row} selling={full.selling} /></Suspense> }
    }
  }
  return <>
    <Opening w={w} top={top} told={told} newest={full?.newest ?? []} examples={examples} />
    {parts.map((part, i) => <Part key={i} part={part} />)}
    {!arranged.length && <HomeArticles w={w} Heading={Heading} />}
    {region && !canPay && !parts.some((p) => p.kind === "newest") && <p className="panel">{t.noCheckout}</p>}
  </>
}
const Heading = ({ id, children }: { id?: string; children: string }) => <h2 id={id}>{children}</h2>

/**
 * Tall panels in a row that slides, beside the categories in large words. The panels are the staff's
 * banners, and otherwise the shop itself with its newest covers and then some of its categories.
 */
function Opening({ w, top, told, newest, examples }: { w: Where; top: Branch[]; told: Told[]; newest: Product[]; examples: Map<string, Product> }) {
  const { shop, country, lang, t, path } = w
  const name = `${shop.name} ${countryName(country, lang)}`, tagline = shop.brand.tagline[lang]
  const covers = newest.flatMap((p) => { const picture = coverOf(w, p); return picture ? [{ p, picture }] : [] })
  // A banner without a picture of its own: the first shows the newest covers, each other one the next cover.
  const still = (i: number) => {
    const own = i ? covers.slice(COVERS + i - 1, COVERS + i) : covers.slice(0, COVERS)
    return <span className={i ? "covers lone" : "covers"}>{own.map(({ p, picture }) => i ? <Picture key={p.id} picture={picture} alt="" sizes="15rem" /> : <span key={p.id}><Picture picture={picture} alt="" sizes="11rem" /></span>)}</span>
  }
  const shown = top.flatMap((c) => { const picture = pictureFor(w.shop, w.lang, "category", c.handle, examples.get(c.id)); return picture ? [{ c, picture }] : [] }).slice(0, PANELS)
  const wide = "(min-width: 1100px) 24rem, (min-width: 760px) 60vw, 100vw"
  return <>
    {told.length > 0 && <h1 className="unseen">{name}</h1>}
    <div className="front">
      {top.length > 0 && <nav aria-label={t.categories}><ul>{top.slice(0, WORDS).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link></li>)}</ul></nav>}
      <div className="slider"><div className="banners" role="group" aria-label={name} tabIndex={0}>
        {told.length > 0 ? told.map((b, i) => <Banner key={i} w={w} banner={b} first={i === 0} sizes={wide} still={still(i)} />) : <>
          <section className="banner"><div><h1>{name}</h1>{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>
            <ul className="covers">{covers.slice(0, COVERS).map(({ p, picture }, i) => <li key={p.id}><Link href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
              <Picture picture={picture} alt={productWords(p, country, lang).title} sizes="11rem" priority={i === 0} /></Link></li>)}</ul></section>
          {shown.map(({ c, picture }) => <section className="banner" key={c.id}><div><h2>{c.name}</h2><Link className="button" href={`${path}/categories/${c.handle}`} prefetch={false}>{t.seeAll}<span className="unseen">: {c.name}</span><Pending /></Link></div>
            <div className="covers lone"><Picture picture={picture} alt="" sizes="15rem" /></div></section>)}
        </>}
      </div><Arrows words={{ prev: t.prev, next: t.nextPage }} /></div>
    </div>
  </>
}

/** Every category with the cover of one of its products. Only where staff ask for the categories: the opening has them already. */
function Aisles({ w, top, examples }: { w: Where; top: Branch[]; examples: Map<string, Product> }) {
  const { t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
    <ul className="aisles">{top.map((c) => {
      const picture = pictureFor(w.shop, w.lang, "category", c.handle, examples.get(c.id))
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
        <span>{c.name}</span>{picture && <Picture picture={picture} alt="" sizes="6rem" />}<Pending />
      </Link></li>
    })}</ul>
  </section>
}

type Full = Row & { list: Product[] }
/** A row, then two short lists beside a panel, a band of large words, and the other categories one at a time. */
function Shelves({ rows, selling, region }: { rows: Row[]; selling: Selling; region: Region }) {
  const first = rows[0]
  if (!first) return <Suspense><Makers selling={selling} region={region} /></Suspense>
  return <Suspense fallback={<Waiting name={first.name} />}><Filled rows={rows} selling={selling} /></Suspense>
}
/** A shop without categories yet still gets its band: its own words, and the brands it sells. */
async function Makers({ selling: { w }, region }: { selling: Selling; region: Region }) {
  const tagline = w.shop.brand.tagline[w.lang], names = (await brands(w.shop, region).catch(() => null))?.brands.map((b) => b.name) ?? []
  const lines = [tagline, names.length > 2 && names.slice(0, WORDS * 2).join(" / ")].filter((x) => !!x) as string[]
  return lines.length > 0 && <Band lines={lines} pause={designText(w.lang).pause} />
}
async function Filled({ rows, selling }: { rows: Row[]; selling: Selling }) {
  const { w } = selling, words = designText(w.lang)
  const all = (await Promise.all(rows.map(async (r): Promise<Full> => ({ ...r, list: await r.products() })))).filter((r) => r.list.length > 1)
  const [first, left, right, panel, ...rest] = all
  const picked = left && right && panel ? [left, right] : []
  // With enough of them the page ends as it began, with a row of its own.
  const last = rest.length > 3 ? rest.at(-1) : undefined, more = last ? rest.slice(0, -1) : rest
  const names = rows.length > 2 ? rows.map((r) => r.name) : [], tagline = w.shop.brand.tagline[w.lang], half = Math.ceil(names.length / 2)
  // Two lines that pass each other: the shop's own words and its categories, or the categories in two halves.
  const lines = (tagline ? [[tagline], names] : names.length > 5 ? [names.slice(0, half), names.slice(half)] : [names]).filter((x) => x.length).map((x) => x.join(" / "))
  const plain = picked.length ? (more.length > 1 ? [] : more) : all.slice(1)
  return <>
    {first && <Shown row={first} selling={selling} />}
    {picked.length > 0 && <section className="section picks" aria-labelledby="picks">
      <div><h2 id="picks">{words.picks}</h2><p>{words.picksMore}</p>
        <div className="short-lists">{picked.map((r) => <div key={r.href}><h3><Link href={r.href} prefetch={false}>{r.name}<Pending /></Link></h3>
          <ul>{r.list.slice(0, PICKED).map((p) => <Pick key={p.id} p={p} selling={selling} />)}</ul></div>)}</div></div>
      <Shown row={panel!} selling={selling} className="stage" />
    </section>}
    {plain.map((r) => <Shown key={r.href} row={r} selling={selling} />)}
    {lines.length > 0 && <Band lines={lines} pause={words.pause} />}
    {picked.length > 0 && more.length > 1 && <section className="section bykind" aria-labelledby="by-kind">
      <header><h2 id="by-kind">{words.byCategory}</h2></header>
      <Tabs label={words.byCategory} tabs={more.map(({ name, href }) => ({ name, href }))}>{more.map((r) => <Covers key={r.href} list={r.list} rail {...selling} />)}</Tabs>
    </section>}
    {last && <Shown row={last} selling={selling} />}
  </>
}
const Waiting = ({ name }: { name: string }) => <section className="section"><header><h2>{name}</h2></header><WaitingRail /></section>
/** The row of a category or a collection that staff put on the page. Nothing with fewer than two products. */
async function Chosen({ row, selling }: { row: Row; selling: Selling }) {
  const list = await row.products()
  return list.length < 2 ? null : <Shown row={{ ...row, list }} selling={selling} />
}
function Shown({ row: { name, href, list }, selling, className = "section" }: { row: Full; selling: Selling; className?: string }): ReactNode {
  return <section className={className} aria-label={name}>
    <header><h2>{name}</h2><Link href={href} prefetch={false}>{selling.w.t.seeAll}<span className="unseen">: {name}</span><Pending /></Link></header>
    <Covers list={list} rail {...selling} />
  </section>
}
/** Large words that pass by. They say nothing that the page doesn't say elsewhere, and anybody can stop them. */
function Band({ lines, pause }: { lines: string[]; pause: string }) {
  return <div className="band"><label><input type="checkbox" className="unseen" /><span className="unseen">{pause}</span><span className="bars" aria-hidden /></label>
    {lines.map((line, i) => <div key={i} aria-hidden>{Array.from({ length: 2 * Math.ceil(WIDE / line.length) }, (_, n) => <span key={n}>{line} / </span>)}</div>)}</div>
}
