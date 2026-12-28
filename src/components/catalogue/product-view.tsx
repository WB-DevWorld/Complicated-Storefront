import { WhenBack } from "../wanted"
import Link from "next/link"
import { Suspense } from "react"
import { extrasOf, kindOf } from "@/commerce/extras"
import type { ProductFacts } from "@/commerce/product"
import { byCode } from "@/lib/catalogue"
import type { Product } from "@/lib/medusa"
import { Picture } from "@/media/picture"
import { Breadcrumbs } from "@/seo/structured"
import { designText } from "@/text/designs"
import { Icon, Notice, Pending } from ".."
import { ShopPromises } from "../content"
import { pageOf, slides } from "../designs/shared"
import { PageLinks } from "../page-links"
import { Reviews, Stars } from "../reviews"
import { SoldBy } from "../sold-by"
import { AskPrice } from "./ask-price"
import { Buy } from "./buy"
import { Description } from "./description"
import { Fold } from "./fold"
import { Gallery } from "./gallery"
import { Heed } from "./heed"
import { Keep } from "./keep"
import { keepWords } from "./keep-words"
import { NewRow } from "./new-row"
import { Products, WaitingRail } from "./product-card"
import { Recent } from "./recent"
import { Sending } from "./sending"
import { Counts, Customers, Nearby } from "./signals"
import { isColour, Swatch } from "./swatch"

/** Up to so many specifications fit under the picture (`tucked` in designs/shared.ts). */
const FEW = 8
/** One row of what goes with a product. */
const NEEDS = 5

/** The product page of every design that doesn't draw its own. */
export function ProductView({ facts: x }: { facts: ProductFacts }) {
  const { w, price, stock, files, videos, pictures: shown } = x, { shop, lang, t, path } = w, words = designText(lang)
  const extra = extrasOf(x.product, w.country, lang), kind = kindOf(x.product.variants.find((v) => v.id === x.variant), lang), specs = specsOf(x, extra, words)
  // What people who know the product say goes with it. Never the product itself, and not again among the others like it.
  const needs = extra.needs.length ? byCode(shop, x.region, extra.needs, NEEDS + 1).then((all) => all.filter((p) => p.id !== x.id).slice(0, NEEDS)) : Promise.resolve([])
  const look = pageOf(shop.brand.design)
  const links = (list: typeof files) => <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>
  const parts = [
    extra.features.length > 0 && { id: "features", title: words.highlights, inside: <ul className="highlights">{extra.features.map((f, i) => <li key={i}>{f}</li>)}</ul> },
    x.description && { id: "description", title: t.description, inside: <Description source={x.description} more={look.folded ? undefined : t.readAll} /> },
    specs.length > 0 && { id: "specs", title: t.specs, inside: specs.map((g) => <table key={g.group}>{g.group && <caption>{g.group}</caption>}
      <tbody>{g.specs.map((s, i) => <tr key={i}><th scope="row">{s.name}</th><td>{s.value}</td></tr>)}</tbody></table>) },
    files.length > 0 && { id: "files", title: t.files, inside: links(files) },
    videos.length > 0 && { id: "videos", title: t.videos, inside: links(videos) },
    extra.questions.length > 0 && { id: "questions", title: words.questions, inside: <dl className="asks">{extra.questions.map((q) => <div key={q.question}><dt>{q.question}</dt><dd>{q.answer}</dd></div>)}</dl> },
  ].filter((part) => !!part)
  const facts = parts.map((part) => <Fold key={part.id} shop={shop} id={part.id} title={part.title} open={part.id === "description" || part.id === "features"} close={t.close}>{part.inside}</Fold>)
  // The points, the description, which folds when it is long, and a short table of facts. A long table keeps the width of the page.
  const tucked = look.tucked ? facts.filter((_, i) => ["features", "description"].includes(parts[i]!.id) || (parts[i]!.id === "specs" && specs.reduce((n, g) => n + g.specs.length, 0) <= FEW)) : []
  const under = facts.filter((f) => !tucked.includes(f))
  const after = <>
    <Nearby w={w} buy={!!x.buy && !x.collect} />
    <Customers w={w} />
    {look.promises && <ShopPromises w={w} />}
  </>
  return <>
    <Breadcrumbs where={w} items={[...x.way.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: x.title, tail: `/products/${encodeURIComponent(x.handle)}` }]} />
    {look.jump && parts.length > 1 && <nav className="jump" aria-label={t.onThisPage}><ul>{parts.map((part) => <li key={part.id}><a href={`#${part.id}`}>{part.title}</a></li>)}</ul></nav>}
    <article className={tucked.length ? "product tucked" : "product"}>
      <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
        slides={shown.length ? shown.map((one, i) => <Picture key={one.src} picture={one} alt={one.alt ?? (i ? `${x.title}, ${t.picture.toLowerCase()} ${i + 1}` : x.title)} sizes="(min-width: 900px) 40rem, 100vw" priority={i === 0} />) : [<Picture key="none" alt="" />]}
        thumbs={shown.map((one) => <Picture key={one.src} picture={one} alt="" sizes="4.5rem" />)}
        large={shown.map((one) => one.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? one.src)} />
      <div>
        <Notice t={t} code={x.error} />
        {x.brand && <p className="soft maker">{x.brand.href ? <Link href={x.brand.href} prefetch={false}>{x.brand.name}</Link> : x.brand.name}</p>}
        <h1>{x.title}</h1>
        <Stars shop={shop} product={x.id} t={t} lang={lang} to="#reviews" />
        {x.code && <p className="soft code">{t.code}: {x.code}</p>}
        {extra.summary && <p className="brief">{extra.summary}</p>}
        <div className="big">
          {!price ? <p>{t.noPrice}</p> : <>{price.was && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s> </>}<span className="price">{price.now}</span>{kind.unit && <span className="soft"> / {kind.unit}</span>}{price.percent && <> <span className="off">−{price.percent}%</span></>}</>}
          {kind.saleEnds && <p className="soft">{words.ends} <time dateTime={kind.saleEnds.toISOString()}>{kind.saleEnds.toLocaleDateString(lang, { day: "numeric", month: "long", timeZone: "UTC" })}</time></p>}
          {price?.everybody && <p>{t.yourPrice}. <span className="soft">{t.publicPrice}: {price.everybody}. {t.yourPriceMore}</span></p>}
          {price?.pack && <p>{price.pack.pieces} {t.piecesInPack}, {price.pack.each} {t.forOne}</p>}
          {price?.unit && <p className="soft">{price.unit}</p>}
          {price?.local && <p className="soft">{t.about} {price.local.amount}. {t.rateAt} {price.local.at}. {t.yourBank}</p>}
        </div>
        {stock && <p className={`stock ${stock.yes ? "yes" : "no"}`}>{!stock.yes ? t.outOfStock : stock.left !== undefined ? `${t.onlyLeft} ${stock.left}` : t.inStock}{stock.seller && <span> · <SoldBy w={w} seller={stock.seller} page={stock.sellerPage} /></span>}</p>}
        <Counts w={w} product={x.id} />
        {x.choices.map((g, i) => <div className="option" key={i}>
          <h2>{g.title}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={c.href} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.option) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        {look.folded === "panels" && facts.length > 0 && <div className="openers">{facts}</div>}
        <Heed notices={x.notices} title={t.heed} />
        <Buy key={x.variant} steps={x.steps} form={x.buy ? { ...x.buy, words: { quantity: t.quantity, add: t.add, buyNow: t.buyNow, fewer: t.fewer, more: t.more } } : undefined}
          bar={price && { title: x.title, price: price.now, picture: shown[0] }}
          keep={<Keep small shop={shop.id} path={path} id={x.id} name={x.title} words={keepWords(t)} />}
          words={{ bulk: t.bulk, ...x.stepWords }} />
        <Keep shop={shop.id} path={path} id={x.id} name={x.title} words={keepWords(t)} />
        <AskPrice w={w} variant={x.variant} />
        {x.several.length > 0 && <details className="panel sizes"><summary>{t.several}<Icon name="next" /></summary>
          <form method="post" action={x.add}><input type="hidden" name="handle" value={x.handle} /><table>
            <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
            <tbody>{x.several.map((kind) => <tr key={kind.id}><td>{kind.title}</td><td>{kind.price}</td>
              <td><input type="number" name={`q.${kind.id}`} aria-label={`${t.quantity}, ${kind.title}`} min={0} max={kind.max} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
          </table><button>{t.addAll}</button></form></details>}
        {x.canBuy && stock && price && <Sending w={w} region={x.region} company={x.company} place={x.place} collect={x.collect} seller={stock.seller} />}
        <WhenBack facts={x} />
        {!x.canPay && <p className="panel">{t.noCheckout}</p>}
        {x.refused && <p className="panel">{x.refused}</p>}
        {x.ask && <p className="ask"><a className="button quiet" href={x.ask} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a></p>}
        <PageLinks w={w} of={["delivery", "returns"]} />
        {!tucked.length && after}
        {!look.below && look.folded !== "panels" && facts}
      </div>
      {tucked.length > 0 && <><div className="told">{tucked}</div><div>{after}</div></>}
    </article>
    {look.below && under.length > 0 && <div className="under">{under}</div>}
    {extra.needs.length > 0 && <Suspense><Needs list={needs} title={words.needs} selling={x.selling} /></Suspense>}
    <Reviews w={w} product={x.id} write={`${x.here}/review`} />
    {x.related && <Suspense fallback={<section className="section"><h2>{t.related}</h2><WaitingRail /></section>}>
      <Related facts={x} needs={needs} />
    </Suspense>}
    {!x.related && <NewRow w={w} but={x.id} above={needs} />}
    <Recent key={x.id} shop={shop.id} path={path} now={x.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

/** Model first and what it is for last, around what the product's record lists. Nothing twice. */
function specsOf({ specs }: ProductFacts, extra: ReturnType<typeof extrasOf>, words: ReturnType<typeof designText>): ProductFacts["specs"] {
  const has = (name: string) => specs.some((g) => g.specs.some((s) => s.name.toLowerCase() === name.toLowerCase()))
  const own = (name: string, value?: string) => (value && !has(name) ? [{ name, value }] : [])
  const first = own(words.model, extra.model), last = own(words.uses, extra.applications.join(", ")), [head, ...rest] = specs
  if (head && !head.group) return [{ ...head, specs: [...first, ...head.specs, ...last] }, ...rest]
  return first.length + last.length ? [{ group: "", specs: [...first, ...last] }, ...specs] : specs
}
async function Needs({ list, title, selling }: { list: Promise<Product[]>; title: string; selling: ProductFacts["selling"] }) {
  const all = await list
  return all.length ? <section className="section goes-with"><h2>{title}</h2><Products list={all} rail {...selling} /></section> : null
}
async function Related({ facts: { related, selling, id }, needs }: { facts: ProductFacts; needs: Promise<Product[]> }) {
  const { t, shop } = selling.w, [all = [], above] = await Promise.all([related?.(slides(shop.brand.design) ? 12 : 6), needs]), shown = new Set(above.map((p) => p.id)), list = all.filter((p) => !shown.has(p.id))
  return list.length ? <section className="section"><h2>{t.related}</h2><Products list={list} rail {...selling} /></section> : <NewRow w={selling.w} but={id} above={needs} />
}
