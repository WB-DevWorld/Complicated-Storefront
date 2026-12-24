import Link from "next/link"
import { type ReactNode, Suspense } from "react"
import { tradeForm } from "@/auth/trade-request"
import { Icon, Notice, Pending } from "@/components"
import { Buy } from "@/components/catalogue/buy"
import { choices } from "@/components/catalogue/choices"
import { Description } from "@/components/catalogue/description"
import { type Attachment, isPackChoice, type specifications } from "@/components/catalogue/facts"
import { Gallery } from "@/components/catalogue/gallery"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { mostOf } from "@/components/catalogue/offer"
import { Products, type Selling, WaitingRail } from "@/components/catalogue/product-card"
import { Recent } from "@/components/catalogue/recent"
import { Sending } from "@/components/catalogue/sending"
import { isColour, Swatch } from "@/components/catalogue/swatch"
import { pageOf, said } from "@/components/content"
import { Reviews, Stars } from "@/components/reviews"
import { brandHandle, brandOf, listing, type Scope } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import type { Product, Region, Variant } from "@/lib/medusa"
import { money, type Step } from "@/lib/money"
import type { place } from "@/lib/page"
import { ratingOf } from "@/lib/reviews"
import { Picture } from "@/media/picture"
import type { Shown } from "@/media/pictures"
import { clip, localWords, plain } from "@/seo/words"
import { Reach } from "./frame"
import { Spots } from "./live"
import { Mark, markFor } from "./marks"
import { pointsOf } from "./points"
import { atlasText } from "./text"

type Where = ReturnType<typeof place>
export type AtlasProductProps = {
  w: Where; p: Product; v?: Variant; region: Region; canPay: boolean; /** Sold here, and may be sent to this country. */ canBuy: boolean
  goes: "yes" | "ask" | "no"; seller: { sold: boolean; name: string | null }; stock: boolean; /** Counted pieces left, where Medusa counts them. */ left?: number
  title: string; description?: string | null; /** What one costs, and before a sale. */ price?: number; off: { was: number; off: number } | null
  /** The same in the visitor's own money, with the day of the rate. */ local?: ReactNode
  steps: Step[]; pieces?: number; kinds: Variant[]; shown: Shown[]; specs: ReturnType<typeof specifications>; files: Attachment[]; videos: Attachment[]
  whatsapp?: string; near: Scope | null; selling: Selling; error?: string
}
const FEW = 5, SPECS = 8, GLANCE = 4, NEED = 3, ROW = 12, SHORT = 190
/** The shop's own pages that belong under "Delivery and returns", when it has them. */
const POLICIES = /^(delivery|shipping|returns?|refunds?|warranty|payment|faq|questions)(-|$)/

export function AtlasProduct(x: AtlasProductProps) {
  const { w, p, v, region, canPay, canBuy, goes, seller, stock, left, title, price, off, steps, kinds, shown, specs, files, videos, near, selling } = x
  const { shop, country, lang, t, path } = w, { currency } = selling, words = atlasText(lang)
  const here = `${path}/products/${encodeURIComponent(p.handle)}`, m = (n: number) => money(n, currency, lang)
  const brand = brandOf(p), maker = brand && brandHandle(brand), rating = ratingOf(shop, p.id)
  const points = pointsOf(x.description), facts = specs.flatMap((g) => g.specs)
  const short = localWords(p, country, lang).short_description ?? (points.length ? undefined : clip(plain(x.description), SHORT))
  const policies = shop.content.pages.filter((q) => POLICIES.test(q.name)).flatMap((q) => { const page = pageOf(w, q.name); return page && !page.hidden ? [{ ...page, name: q.name }] : [] })
  const promises = shop.content.home.flatMap((s) => (s.kind === "promises" ? s.promises : [])).flatMap((q) => { const name = said(shop, q.title, lang); return name ? [{ ...name, to: q.to }] : [] })
  const pays = [...new Set(shop.payments.map((q) => q.label[lang]))]
  const spots = [{ id: "overview", name: words.overview }, facts.length > SPECS && { id: "specs", name: t.specs }, rating && { id: "reviews", name: `${t.reviews} (${rating.count})` }, files.length + videos.length > 0 && { id: "files", name: files.length ? t.files : t.videos }, policies.length > 0 && { id: "policies", name: words.delivery }].filter((s) => !!s)
  const links = (list: Attachment[]) => <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>
  const table = (list: typeof facts) => <table><tbody>{list.map((s, i) => <tr key={i}><th scope="row">{s.name}</th><td>{s.value}</td></tr>)}</tbody></table>
  const saving = (amount: number) => { const cut = price ? Math.floor((1 - amount / price) * 1000) / 10 : 0; return cut > 0 ? `${cut.toLocaleString(lang)}%` : "–" }

  return <>
    <article className="product">
      <div className="stand">
        <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
          slides={shown.length ? shown.map((s, i) => <Picture key={s.src} picture={s} alt={s.alt ?? (i ? `${title}, ${t.picture.toLowerCase()} ${i + 1}` : title)} sizes="(min-width: 1200px) 30rem, (min-width: 700px) 45vw, 100vw" priority={i === 0} />) : [<Picture key="none" alt="" />]}
          thumbs={shown.map((s) => <Picture key={s.src} picture={s} alt="" sizes="5rem" />)}
          large={shown.map((s) => s.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? s.src)} />
        {off && off.off > 0 && <span className="off" aria-hidden>−{off.off}%</span>}
        {facts.length >= GLANCE && <ul className="glance">{facts.slice(0, GLANCE).map((s, i) => <li key={i}><span className="dot"><Mark name={markFor(s.name)} /></span><span><small>{s.name}</small>{s.value}</span></li>)}</ul>}
      </div>

      <div className="deal">
        <Notice t={t} code={x.error} />
        <h1>{title}</h1>
        <div className="line">
          {v?.sku && <span>{words.sku}: {v.sku}</span>}
          {brand && <span>{t.brand}: {maker ? <Link href={`${path}/brands/${maker}`} prefetch={false}>{brand}</Link> : <strong>{brand}</strong>}</span>}
          <Stars shop={shop} product={p.id} t={t} lang={lang} to="#reviews" />
        </div>
        {v && <p className={`pill stock ${stock ? "yes" : "no"}`}><Mark name={stock ? "check" : "box"} />{!stock ? t.outOfStock : left !== undefined && left <= FEW ? `${t.onlyLeft} ${left}` : t.inStock}</p>}
        <div className="big">
          {price === undefined ? <p>{t.noPrice}</p> : <p className="cost">{off && <s className="was"><span className="unseen">{t.priceBefore}: </span>{m(off.was)}</s>}<span className="price">{m(price)}</span>{off && off.off > 0 && <span className="saved">{words.save} {off.off}%</span>}</p>}
          {v?.public_amount !== undefined && <p>{t.yourPrice}. <span className="soft">{t.publicPrice}: {m(v.public_amount)}. {t.yourPriceMore}</span></p>}
          {x.pieces && price !== undefined && <p>{x.pieces} {t.piecesInPack}, {m(price / x.pieces)} {t.forOne}</p>}
          {x.local}
        </div>
        {short && <p className="short">{short}</p>}
        {choices(p, v).map((g, i) => <div className="option" key={i}>
          <h2>{isPackChoice(g.title) ? t.packSize : g.title ?? t.choices}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={`${here}?v=${c.variant}`} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.title) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        <Buy key={v?.id} words={{ bulk: t.bulk, pieces: t.quantity, priceEach: t.priceEach, saving: words.saving }}
          steps={steps.map(({ from, to, amount }) => ({ from, to, pieces: to === null ? `${from}+` : from === to ? `${from}` : `${from} – ${to}`, price: m(amount), saving: saving(amount) }))}
          form={v && price !== undefined && stock && canBuy ? { action: `${path}/basket/add`, variant: v.id, handle: p.handle, max: mostOf(v), words: { quantity: t.quantity, add: t.add, buyNow: t.buyNow, fewer: t.fewer, more: t.more } } : undefined}
          bar={price === undefined ? undefined : { title, price: m(price), picture: shown[0] }}
          keep={<Keep small shop={shop.id} path={path} id={p.id} name={title} words={keepWords(t)} />}
          under={<Keep shop={shop.id} path={path} id={p.id} name={title} words={keepWords(t)} />} />
        {canBuy && kinds.length > 1 && <details className="panel sizes"><summary>{t.several}<Icon name="next" /></summary>
          <form method="post" action={`${path}/basket/add`}><input type="hidden" name="handle" value={p.handle} /><table>
            <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
            <tbody>{kinds.map((k) => <tr key={k.id}><td>{k.title}</td><td>{m(k.calculated_price!.calculated_amount)}</td>
              <td><input type="number" name={`q.${k.id}`} aria-label={`${t.quantity}, ${k.title}`} min={0} max={mostOf(k)} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
          </table><button>{t.addAll}</button></form></details>}
        {!canPay && <p className="panel">{t.noCheckout}</p>}
        {goes !== "yes" && <p className="panel">{goes === "ask" ? t.askFirst : t.notSent} {countryName(country, lang)}.</p>}
        {tradeForm(w) && <aside className="trade"><Mark name="building" /><div><strong>{words.tradeTitle}</strong><p>{t.tradeWhy}</p></div><Link className="button quiet" href={`${path}/account/trade`} prefetch={false}>{t.tradeGo}</Link></aside>}
      </div>

      <div className="about">
        <section className="atlas-side" aria-labelledby="who">
          <h2 id="who"><Mark name="building" />{seller.name && seller.sold ? `${t.soldBy} ${seller.name}` : shop.name}</h2>
          {shop.brand.tagline[lang] && <p className="soft">{shop.brand.tagline[lang]}</p>}
          <Reach w={w} />
          {x.whatsapp && <p><a className="more" href={x.whatsapp} rel="nofollow noopener" target="_blank">{t.askWhatsApp}<Icon name="next" /></a></p>}
        </section>
        {canBuy && stock && price !== undefined && <Suspense><Sending w={w} region={region} /></Suspense>}
        {(promises.length > 0 || policies.length > 0) && <section className="atlas-side" aria-labelledby="know">
          <h2 id="know"><Mark name="shield" />{words.confidence}</h2>
          <ul className="ticks">{promises.map((q, i) => <li key={i} lang={q.lang === lang ? undefined : q.lang}><Mark name="check" />{q.words}</li>)}</ul>
          {policies.map((q) => <p key={q.name}><Link className="more" href={`${path}/pages/${q.name}`} lang={q.foreign} prefetch={false}>{q.title}<Icon name="next" /></Link></p>)}
        </section>}
        {pays.length > 0 && <section className="atlas-side pays" aria-labelledby="pays"><h2 id="pays">{words.payments}</h2><ul>{pays.map((q) => <li key={q}>{q}</li>)}</ul></section>}
      </div>
    </article>

    {spots.length > 1 && <Spots label={t.onThisPage} spots={spots} />}
    <div className="overview" id="overview">
      {points.length > 0 && <section className="atlas-card"><h2>{words.features}</h2><ul className="ticks full">{points.map((q, i) => <li key={i}><Mark name="check" />{q}</li>)}</ul></section>}
      {facts.length > 0 && <section className="atlas-card facts" id={facts.length > SPECS ? undefined : "specs"}><h2>{t.specs}</h2>{table(facts.slice(0, SPECS))}{facts.length > SPECS && <p><a className="more" href="#specs">{t.seeAll}<Icon name="next" /></a></p>}</section>}
      {x.description && !points.length && <section className="atlas-card wide" id="description"><h2>{t.description}</h2><Description source={x.description} more={t.readAll} /></section>}
      {near && <Suspense fallback={<section className="atlas-card need"><h2>{words.need}</h2><p className="wait">&nbsp;</p></section>}><Need to={p} scope={near} region={region} selling={selling} title={words.need} /></Suspense>}
    </div>
    {x.description && points.length > 0 && <section className="atlas-card" id="description"><h2>{t.description}</h2><Description source={x.description} more={t.readAll} /></section>}
    {facts.length > SPECS && <section className="atlas-card facts" id="specs"><h2>{t.specs}</h2><div className="groups">{specs.map((g) => <div key={g.group}>{g.group && <h3>{g.group}</h3>}{table(g.specs)}</div>)}</div></section>}
    {files.length + videos.length > 0 && <section className="atlas-card" id="files"><h2>{files.length ? t.files : t.videos}</h2>{links([...files, ...videos])}</section>}
    <Reviews w={w} product={p.id} write={`${here}/review`} />
    {policies.length > 0 && <section className="atlas-card" id="policies"><h2>{words.delivery}</h2><ul className="policies">{policies.map((q) => <li key={q.name} lang={q.foreign}><h3><Link href={`${path}/pages/${q.name}`} prefetch={false}>{q.title}</Link></h3><p>{q.description ?? clip(q.opening, SHORT)}</p></li>)}</ul></section>}
    {near && <Suspense fallback={<section className="section"><h2>{t.related}</h2><WaitingRail /></section>}><Alike to={p} scope={near} region={region} selling={selling} /></Suspense>}
    <Recent key={p.id} shop={shop.id} path={path} now={p.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

type NearProps = { to: Product; scope: Scope; region: Region; selling: Selling }
/** Never a reason to lose the page. */
const alike = async ({ to, scope, region, selling }: NearProps) =>
  (await listing(selling.w.shop, region, { ...scope, filters: { inStock: true }, sort: "newest", limit: ROW + NEED + 1, offset: 0 }).catch(() => null))?.products.filter((p) => p.id !== to.id) ?? []
async function Need({ title, ...near }: NearProps & { title: string }) {
  const list = await alike(near)
  return list.length ? <section className="atlas-card need"><h2>{title}</h2><Products list={list.slice(0, NEED)} {...near.selling} /></section> : null
}
async function Alike(near: NearProps) {
  const list = (await alike(near)).slice(NEED)
  return list.length ? <section className="section"><header><h2>{near.selling.w.t.related}</h2></header><Products list={list} rail {...near.selling} /></section> : null
}
